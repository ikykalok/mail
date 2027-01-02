import type { Env, GmailAccountRow } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import {
  base64UrlDecode,
  decryptSecret,
  encryptSecret,
  signJwt,
  verifyJwt,
} from '../lib/crypto';
import {
  buildRfc2822Mime,
  encodeMimeForGmailRaw,
  formatGmailMessageDetail,
  getEncryptionSecret,
  gmailFetch,
  listGmailMessages,
} from '../lib/gmailApi';
import type { GmailRawMessage } from '../lib/gmailApi';
import { corsHeaders, errorResponse, jsonResponse } from '../lib/validation';
import { toPublicGmailUser } from '../lib/activity';

const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
].join(' ');

function getCallbackUrl(request: Request): string {
  const url = new URL(request.url);
  if (url.hostname === 'api.itsalok.in') {
    return 'https://api.itsalok.in/api/v1/gmail/oauth/callback';
  }
  return `${url.origin}/api/v1/gmail/oauth/callback`;
}

export async function handleGmailRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // 1. GET /api/v1/gmail/oauth/start?platform=web|android&mode=redirect|json
  if (method === 'GET' && path === '/api/v1/gmail/oauth/start') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return errorResponse('Google OAuth is not configured on this Worker.', 503, request, env);
    }
    const url = new URL(request.url);
    const platform = url.searchParams.get('platform') === 'android' ? 'android' : 'web';
    const mode = url.searchParams.get('mode') === 'json' ? 'json' : 'redirect';
    const ownerToken = url.searchParams.get('ownerToken') || '';
    let ownerUserId = '';
    if (ownerToken) {
      const payload = await verifyJwt(ownerToken, env.JWT_SECRET);
      if (payload && payload.provider !== 'gmail') {
        ownerUserId = payload.sub;
      }
    }

    const stateJwt = await signJwt(
      {
        sub: platform,
        jti: crypto.randomUUID(),
        email: ownerUserId,
      },
      env.JWT_SECRET,
      600,
    );

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', getCallbackUrl(request));
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', GOOGLE_OAUTH_SCOPES);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent select_account');
    authUrl.searchParams.set('state', stateJwt);

    if (mode === 'json') {
      return jsonResponse(
        {
          authUrl: authUrl.toString(),
          redirectUri: getCallbackUrl(request),
        },
        200,
        request,
        env,
      );
    }

    return Response.redirect(authUrl.toString(), 302);
  }

  // 2. GET /api/v1/gmail/oauth/callback
  if (method === 'GET' && path === '/api/v1/gmail/oauth/callback') {
    const url = new URL(request.url);
    const oauthErr = url.searchParams.get('error');
    const code = url.searchParams.get('code') || '';
    const state = url.searchParams.get('state') || '';

    const statePayload = await verifyJwt(state, env.JWT_SECRET);
    const platform = statePayload?.sub === 'android' ? 'android' : 'web';
    const ownerUserId = statePayload?.email || null;
    const webOrigin = (env.WEB_ORIGIN || 'https://mail.itsalok.in').replace(/\/+$/, '');

    if (oauthErr || !code || !statePayload) {
      const errMsg = encodeURIComponent(oauthErr || 'Google sign-in was cancelled or expired.');
      if (platform === 'android') {
        return Response.redirect(`mymail://oauth/gmail?error=${errMsg}`, 302);
      }
      return Response.redirect(`${webOrigin}/?gmail_error=${errMsg}`, 302);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID || '',
        client_secret: env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: getCallbackUrl(request),
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const detail = await tokenRes.text().catch(() => '');
      const errMsg = encodeURIComponent(`OAuth token exchange failed (${tokenRes.status}): ${detail.slice(0, 120)}`);
      return Response.redirect(
        platform === 'android'
          ? `mymail://oauth/gmail?error=${errMsg}`
          : `${webOrigin}/?gmail_error=${errMsg}`,
        302,
      );
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!userRes.ok) {
      const errMsg = encodeURIComponent('Failed to load Google profile.');
      return Response.redirect(
        platform === 'android'
          ? `mymail://oauth/gmail?error=${errMsg}`
          : `${webOrigin}/?gmail_error=${errMsg}`,
        302,
      );
    }

    const profile = (await userRes.json()) as {
      sub: string;
      email: string;
      name?: string;
      picture?: string;
    };
    const email = profile.email.toLowerCase();
    const displayName = (profile.name || email.split('@')[0] || 'Gmail User').slice(0, 80);
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + Math.max(300, Number(tokenJson.expires_in || 3500));
    const encKey = getEncryptionSecret(env);
    const encAccess = await encryptSecret(tokenJson.access_token, encKey);

    const existing = await env.DB.prepare('SELECT * FROM gmail_accounts WHERE email = ?')
      .bind(email)
      .first<GmailAccountRow>();

    let accountId: string;
    if (existing) {
      accountId = existing.id;
      const encRefresh = tokenJson.refresh_token
        ? await encryptSecret(tokenJson.refresh_token, encKey)
        : existing.encrypted_refresh_token;

      await env.DB.prepare(
        `UPDATE gmail_accounts
         SET display_name = ?, avatar_url = ?, encrypted_access_token = ?, encrypted_refresh_token = ?,
             token_expires_at = ?, updated_at = ?, owner_user_id = COALESCE(?, owner_user_id)
         WHERE id = ?`,
      )
        .bind(displayName, profile.picture || null, encAccess, encRefresh, expiresAt, now, ownerUserId, accountId)
        .run();
    } else {
      accountId = crypto.randomUUID();
      const encRefresh = tokenJson.refresh_token
        ? await encryptSecret(tokenJson.refresh_token, encKey)
        : '';

      await env.DB.prepare(
        `INSERT INTO gmail_accounts (
          id, owner_user_id, google_sub, email, display_name, avatar_url,
          encrypted_access_token, encrypted_refresh_token, token_expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          accountId,
          ownerUserId,
          profile.sub,
          email,
          displayName,
          profile.picture || null,
          encAccess,
          encRefresh,
          expiresAt,
          now,
          now,
        )
        .run();
    }

    const exchangeCode = crypto.randomUUID();
    await env.DB.prepare(
      'INSERT INTO gmail_oauth_codes (code, gmail_account_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    )
      .bind(exchangeCode, accountId, now + 300, now)
      .run();

    if (platform === 'android') {
      const deepLink = `mymail://oauth/gmail?code=${encodeURIComponent(exchangeCode)}`;
      return new Response(
        `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${deepLink}"></head><body style="font-family:sans-serif;text-align:center;padding:48px;"><h3>Returning to My Mail...</h3><p><a href="${deepLink}">Open My Mail App</a></p><script>window.location.href=${JSON.stringify(deepLink)};</script></body></html>`,
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
      );
    }

    return Response.redirect(`${webOrigin}/?gmail_connected=1&code=${encodeURIComponent(exchangeCode)}`, 302);
  }

  // 3. POST /api/v1/gmail/oauth/exchange
  if (method === 'POST' && path === '/api/v1/gmail/oauth/exchange') {
    let body: { code?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }
    const code = (body.code || '').trim();
    if (!code) return errorResponse('Missing exchange code.', 400, request, env);

    const now = Math.floor(Date.now() / 1000);
    const codeRow = await env.DB.prepare(
      'SELECT * FROM gmail_oauth_codes WHERE code = ? AND expires_at > ?',
    )
      .bind(code, now)
      .first<{ code: string; gmail_account_id: string }>();

    if (!codeRow) {
      return errorResponse('OAuth session expired. Please try Connect Gmail again.', 400, request, env);
    }

    const account = await env.DB.prepare('SELECT * FROM gmail_accounts WHERE id = ?')
      .bind(codeRow.gmail_account_id)
      .first<GmailAccountRow>();

    await env.DB.prepare('DELETE FROM gmail_oauth_codes WHERE code = ?').bind(code).run();

    if (!account) {
      return errorResponse('Gmail account not found.', 404, request, env);
    }

    const token = await signJwt(
      {
        sub: account.id,
        jti: crypto.randomUUID(),
        email: account.email,
        provider: 'gmail',
      },
      env.JWT_SECRET,
      60 * 60 * 24 * 180,
    );

    return jsonResponse(
      {
        token,
        user: toPublicGmailUser(account),
        activityDays: [],
      },
      200,
      request,
      env,
    );
  }

  // Authenticated Gmail endpoints below
  if (!path.startsWith('/api/v1/gmail/')) return null;

  const auth = await authenticateRequest(request, env, { touch: true });
  if (!auth || auth.provider !== 'gmail') {
    return errorResponse('Gmail authentication required.', 401, request, env);
  }
  const account = auth.gmailAccount;

  // GET /api/v1/gmail/profile
  if (method === 'GET' && path === '/api/v1/gmail/profile') {
    const lblRes = await gmailFetch(account, env, '/labels/INBOX');
    const lbl = lblRes.ok ? ((await lblRes.json()) as { messagesUnread?: number; messagesTotal?: number }) : {};
    return jsonResponse(
      {
        user: toPublicGmailUser(account),
        stats: {
          unreadCount: lbl.messagesUnread ?? 0,
          totalReceived: lbl.messagesTotal ?? 0,
          activeOtpCount: 0,
          trackersBlocked: 0,
        },
      },
      200,
      request,
      env,
    );
  }

  // GET /api/v1/gmail/messages
  if (method === 'GET' && path === '/api/v1/gmail/messages') {
    const url = new URL(request.url);
    const data = await listGmailMessages(account, env, {
      folder: url.searchParams.get('folder') || 'inbox',
      filter: url.searchParams.get('filter') || 'all',
      q: url.searchParams.get('q') || '',
      limit: Number(url.searchParams.get('limit') || 25),
    });
    return jsonResponse(data, 200, request, env);
  }

  // GET /api/v1/gmail/messages/:msgId/attachments/:attId
  const attMatch = path.match(/^\/api\/v1\/gmail\/messages\/([^/]+)\/attachments\/([^/]+)$/);
  if (method === 'GET' && attMatch) {
    const msgId = decodeURIComponent(attMatch[1]);
    let attId = decodeURIComponent(attMatch[2]);
    const url = new URL(request.url);
    let filename = url.searchParams.get('filename') || 'attachment.bin';
    const mime = url.searchParams.get('mime') || 'application/octet-stream';

    const packed = attId.split('__att__');
    if (packed.length >= 2) {
      const rest = packed[1].split('__');
      attId = rest[0];
      if (rest[1]) filename = decodeURIComponent(rest[1]);
    }

    const r = await gmailFetch(
      account,
      env,
      `/messages/${encodeURIComponent(msgId)}/attachments/${encodeURIComponent(attId)}`,
    );
    if (!r.ok) {
      return errorResponse('Attachment not found on Gmail.', 404, request, env);
    }
    const json = (await r.json()) as { data?: string };
    const bytes = json.data ? base64UrlDecode(json.data) : new Uint8Array(0);
    const safeName = filename.replace(/["\r\n]/g, '_');

    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(bytes.byteLength),
        ...corsHeaders(request, env),
      },
    });
  }

  // GET / PATCH / DELETE /api/v1/gmail/messages/:id
  const msgMatch = path.match(/^\/api\/v1\/gmail\/messages\/([^/]+)$/);
  if (msgMatch) {
    const msgId = decodeURIComponent(msgMatch[1]);

    if (method === 'GET') {
      const r = await gmailFetch(account, env, `/messages/${encodeURIComponent(msgId)}?format=full`);
      if (!r.ok) return errorResponse('Message not found in Gmail.', 404, request, env);
      const raw = (await r.json()) as GmailRawMessage;
      const detail = formatGmailMessageDetail(raw, account.email);

      const url = new URL(request.url);
      if (url.searchParams.get('markRead') !== 'false' && !detail.isRead) {
        await gmailFetch(account, env, `/messages/${encodeURIComponent(msgId)}/modify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ removeLabelIds: ['UNREAD'] }),
        });
        detail.isRead = true;
      }

      return jsonResponse({ email: detail }, 200, request, env);
    }

    if (method === 'PATCH') {
      let body: { isRead?: boolean; isStarred?: boolean; folder?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }

      const addLabelIds: string[] = [];
      const removeLabelIds: string[] = [];

      if (body.isRead === true) removeLabelIds.push('UNREAD');
      if (body.isRead === false) addLabelIds.push('UNREAD');
      if (body.isStarred === true) addLabelIds.push('STARRED');
      if (body.isStarred === false) removeLabelIds.push('STARRED');
      if (body.folder === 'archive') removeLabelIds.push('INBOX');
      else if (body.folder === 'spam') {
        addLabelIds.push('SPAM');
        removeLabelIds.push('INBOX');
      } else if (body.folder === 'trash') {
        addLabelIds.push('TRASH');
        removeLabelIds.push('INBOX');
      } else if (body.folder === 'inbox') {
        addLabelIds.push('INBOX');
        removeLabelIds.push('TRASH', 'SPAM');
      } else if (body.folder) {
        addLabelIds.push(body.folder);
      }

      const modRes = await gmailFetch(account, env, `/messages/${encodeURIComponent(msgId)}/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addLabelIds, removeLabelIds }),
      });
      if (!modRes.ok) {
        return errorResponse('Failed to update Gmail message.', modRes.status, request, env);
      }
      const updated = (await modRes.json()) as GmailRawMessage;
      return jsonResponse({ email: formatGmailMessageDetail(updated, account.email) }, 200, request, env);
    }

    if (method === 'DELETE') {
      const r = await gmailFetch(account, env, `/messages/${encodeURIComponent(msgId)}/trash`, {
        method: 'POST',
      });
      if (!r.ok) return errorResponse('Failed to trash Gmail message.', r.status, request, env);
      return jsonResponse({ ok: true, id: msgId }, 200, request, env);
    }
  }

  // POST /api/v1/gmail/send (NEVER Resend - strictly Google Gmail API)
  if (method === 'POST' && path === '/api/v1/gmail/send') {
    let body: {
      to?: string[] | string;
      cc?: string[] | string;
      bcc?: string[] | string;
      subject?: string;
      bodyText?: string;
      bodyHtml?: string;
      inReplyTo?: string;
      threadId?: string;
      draftId?: string;
      attachments?: Array<{ filename: string; contentType?: string; contentBase64: string }>;
    };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const norm = (v?: string[] | string) =>
      (Array.isArray(v) ? v : (v || '').split(/[,;]/))
        .map((s) => s.trim())
        .filter((s) => s.includes('@'));

    const to = norm(body.to);
    if (to.length === 0) return errorResponse('At least one recipient is required.', 400, request, env);

    const mime = buildRfc2822Mime({
      fromName: account.display_name,
      fromEmail: account.email,
      to,
      cc: norm(body.cc),
      bcc: norm(body.bcc),
      subject: (body.subject || '(No Subject)').trim(),
      bodyText: body.bodyText || '',
      bodyHtml: body.bodyHtml,
      inReplyTo: body.inReplyTo,
      attachments: (body.attachments || []).map((a) => ({
        filename: a.filename,
        contentType: a.contentType || 'application/octet-stream',
        contentBase64: a.contentBase64,
      })),
    });

    const raw = encodeMimeForGmailRaw(mime);
    const sendRes = await gmailFetch(account, env, '/messages/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        raw,
        ...(body.threadId ? { threadId: body.threadId } : {}),
      }),
    });

    if (!sendRes.ok) {
      const errText = await sendRes.text().catch(() => '');
      return errorResponse(`Gmail send failed (${sendRes.status}): ${errText.slice(0, 180)}`, 502, request, env);
    }

    const sent = (await sendRes.json()) as { id: string; threadId?: string };
    return jsonResponse(
      {
        ok: true,
        id: sent.id,
        deliveryStatus: 'delivered',
        sentVia: 'gmail_api',
        internalDelivered: 0,
        missingInternal: [],
        notice: 'Sent via Gmail API',
      },
      201,
      request,
      env,
    );
  }

  // POST /api/v1/gmail/drafts
  if (method === 'POST' && path === '/api/v1/gmail/drafts') {
    let body: { to?: string[] | string; cc?: string[] | string; subject?: string; bodyText?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }
    const norm = (v?: string[] | string) =>
      (Array.isArray(v) ? v : (v || '').split(/[,;]/)).map((s) => s.trim()).filter((s) => s.includes('@'));
    const mime = buildRfc2822Mime({
      fromName: account.display_name,
      fromEmail: account.email,
      to: norm(body.to),
      cc: norm(body.cc),
      subject: body.subject || '(Draft)',
      bodyText: body.bodyText || '',
    });
    const r = await gmailFetch(account, env, '/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: encodeMimeForGmailRaw(mime) } }),
    });
    if (!r.ok) return errorResponse('Failed to save Gmail draft.', r.status, request, env);
    const created = (await r.json()) as { id: string };
    return jsonResponse({ ok: true, id: created.id }, 201, request, env);
  }

  // GET / POST /api/v1/gmail/labels
  if (path === '/api/v1/gmail/labels') {
    if (method === 'GET') {
      const r = await gmailFetch(account, env, '/labels');
      if (!r.ok) return jsonResponse({ folders: [] }, 200, request, env);
      const data = (await r.json()) as {
        labels?: Array<{ id: string; name: string; type: string; messagesUnread?: number; messagesTotal?: number }>;
      };
      const folders = (data.labels || [])
        .filter((l) => l.type === 'user')
        .map((l, idx) => ({
          id: l.id,
          name: l.name,
          icon: 'folder',
          sortOrder: idx,
          count: l.messagesTotal ?? 0,
        }));
      return jsonResponse({ folders }, 200, request, env);
    }
    if (method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { name?: string };
      const name = (body.name || '').trim().slice(0, 32);
      if (!name) return errorResponse('Folder name is required.', 400, request, env);
      const r = await gmailFetch(account, env, '/labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }),
      });
      if (!r.ok) return errorResponse('Failed to create Gmail label.', r.status, request, env);
      const created = (await r.json()) as { id: string; name: string };
      return jsonResponse(
        { folder: { id: created.id, name: created.name, icon: 'folder', sortOrder: 10, count: 0 } },
        201,
        request,
        env,
      );
    }
  }

  return null;
}
