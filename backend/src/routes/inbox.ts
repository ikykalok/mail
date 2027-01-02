import type { AttachmentFullRow, AttachmentMetaRow, EmailRow, Env } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { corsHeaders, errorResponse, jsonResponse } from '../lib/validation';
import { base64UrlDecode } from '../lib/crypto';
import {
  formatGmailMessageDetail,
  gmailFetch,
  listGmailMessages,
} from '../lib/gmailApi';
import type { GmailRawMessage } from '../lib/gmailApi';

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function formatEmailSummary(
  row: EmailRow,
  _now: number,
  attachments: AttachmentMetaRow[] = [],
) {
  return {
    id: row.id,
    fromName: row.from_name,
    fromAddress: row.from_address,
    toAddress: row.to_address,
    toAddresses: row.to_addresses || row.to_address,
    ccAddresses: row.cc_addresses,
    subject: row.subject,
    snippet: row.snippet,
    otpCode: row.otp_code || null,
    verificationUrl: row.verification_url,
    otpExpiresAt: null,
    trackersBlocked: row.trackers_blocked,
    hasExternalImages: row.has_external_images === 1,
    isRead: row.is_read === 1,
    isStarred: row.is_starred === 1,
    folder: row.folder || 'inbox',
    isImportant: row.is_important === 1,
    aiSummary: row.ai_summary,
    hasAttachments: row.has_attachments === 1 || attachments.length > 0,
    senderVerified: row.sender_verified === 1,
    inReplyTo: row.in_reply_to,
    threadId: row.thread_id,
    attachments: attachments.map((a) => ({
      id: a.id,
      filename: a.filename,
      contentType: a.content_type,
      sizeBytes: a.size_bytes,
    })),
    receivedAt: row.received_at,
    retentionPolicy: 'permanent' as const,
  };
}

async function fetchAttachmentsMap(
  db: D1Database,
  userId: string,
  emailIds: string[],
): Promise<Map<string, AttachmentMetaRow[]>> {
  const map = new Map<string, AttachmentMetaRow[]>();
  if (emailIds.length === 0) return map;

  const placeholders = emailIds.map(() => '?').join(',');
  const res = await db
    .prepare(
      `SELECT id, email_id, filename, content_type, size_bytes FROM attachments WHERE user_id = ? AND email_id IN (${placeholders})`,
    )
    .bind(userId, ...emailIds)
    .all<AttachmentMetaRow>();

  for (const row of res.results || []) {
    const arr = map.get(row.email_id) || [];
    arr.push(row);
    map.set(row.email_id, arr);
  }
  return map;
}

export async function handleInboxRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // GET /api/v1/attachments/:id
  const attMatch = path.match(/^\/api\/v1\/attachments\/([^/]+)$/);
  if (method === 'GET' && attMatch) {
    const auth = await authenticateRequest(request, env, { allowQueryToken: true, touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    const rawId = decodeURIComponent(attMatch[1]);
    if (auth.provider === 'gmail') {
      const parts = rawId.split('__att__');
      if (parts.length < 2) return errorResponse('Attachment not found.', 404, request, env);
      const msgId = parts[0];
      const rest = parts[1].split('__');
      const attId = rest[0];
      const url = new URL(request.url);
      const filename = url.searchParams.get('filename') || (rest[1] ? decodeURIComponent(rest[1]) : 'attachment.bin');
      const mime = url.searchParams.get('mime') || 'application/octet-stream';

      const r = await gmailFetch(
        auth.gmailAccount,
        env,
        `/messages/${encodeURIComponent(msgId)}/attachments/${encodeURIComponent(attId)}`,
      );
      if (!r.ok) return errorResponse('Attachment not found.', 404, request, env);
      const j = (await r.json()) as { data?: string };
      const bytes = j.data ? base64UrlDecode(j.data) : new Uint8Array(0);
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

    const row = await env.DB.prepare(
      'SELECT * FROM attachments WHERE id = ? AND user_id = ?',
    )
      .bind(rawId, auth.user.id)
      .first<AttachmentFullRow>();

    if (!row) {
      return errorResponse('Attachment not found.', 404, request, env);
    }

    const bytes = base64ToUint8(row.content_base64);
    const safeName = row.filename.replace(/["\r\n]/g, '_');
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': row.content_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Content-Length': String(bytes.byteLength),
        ...corsHeaders(request, env),
      },
    });
  }

  // GET /api/v1/emails/stream
  if (method === 'GET' && path === '/api/v1/emails/stream') {
    const auth = await authenticateRequest(request, env, { allowQueryToken: true, touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    const url = new URL(request.url);
    let lastSeen = Number(url.searchParams.get('since') || 0);
    if (!Number.isFinite(lastSeen) || lastSeen <= 0) {
      lastSeen = Math.floor(Date.now() / 1000) - 5;
    }

    const accountEmail = auth.provider === 'gmail' ? auth.gmailAccount.email : auth.user.email;
    const encoder = new TextEncoder();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();

    const streamWork = async () => {
      try {
        await writer.write(encoder.encode('retry: 1500\n\n'));
        await writer.write(
          encoder.encode(`event: connected\ndata: ${JSON.stringify({ email: accountEmail, lastSeen })}\n\n`),
        );

        const maxIterations = auth.provider === 'gmail' ? 6 : 16;
        const sleepMs = auth.provider === 'gmail' ? 4000 : 1500;
        for (let i = 0; i < maxIterations; i++) {
          if (request.signal.aborted) break;
          const now = Math.floor(Date.now() / 1000);

          if (auth.provider === 'gmail') {
            const gRes = await listGmailMessages(auth.gmailAccount, env, { folder: 'inbox', limit: 8 }).catch(() => null);
            const fresh = (gRes?.emails || []).filter((e) => e.receivedAt > lastSeen).reverse();
            for (const item of fresh) {
              if (item.receivedAt > lastSeen) lastSeen = item.receivedAt;
              await writer.write(encoder.encode(`event: new_email\ndata: ${JSON.stringify(item)}\n\n`));
            }
          } else {
            const rows = await env.DB.prepare(
              `SELECT * FROM emails WHERE user_id = ? AND folder = 'inbox' AND received_at > ? ORDER BY received_at ASC LIMIT 20`,
            )
              .bind(auth.user.id, lastSeen)
              .all<EmailRow>();

            const items = rows.results || [];
            if (items.length > 0) {
              const attMap = await fetchAttachmentsMap(
                env.DB,
                auth.user.id,
                items.map((r) => r.id),
              );
              for (const row of items) {
                if (row.received_at > lastSeen) {
                  lastSeen = row.received_at;
                }
                const payload = formatEmailSummary(row, now, attMap.get(row.id) || []);
                await writer.write(
                  encoder.encode(`event: new_email\ndata: ${JSON.stringify(payload)}\n\n`),
                );
              }
            } else if (i % 4 === 3) {
              await writer.write(encoder.encode(`event: ping\ndata: ${JSON.stringify({ ts: now })}\n\n`));
            }
          }

          await new Promise((resolve) => setTimeout(resolve, sleepMs));
        }
      } catch {
        // Client disconnected cleanly
      } finally {
        try {
          await writer.close();
        } catch {
          // ignore
        }
      }
    };

    void streamWork();

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        ...corsHeaders(request, env),
      },
    });
  }

  // GET /api/v1/emails
  if (method === 'GET' && path === '/api/v1/emails') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    const url = new URL(request.url);
    const filter = (url.searchParams.get('filter') || 'all').toLowerCase();
    const folder = (url.searchParams.get('folder') || '').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const sort = (url.searchParams.get('sort') || 'newest').toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 60)));

    if (auth.provider === 'gmail') {
      const data = await listGmailMessages(auth.gmailAccount, env, {
        folder: folder || 'inbox',
        filter,
        q: url.searchParams.get('q') || '',
        limit: Math.min(35, limit),
      });
      if (sort === 'oldest') data.emails.reverse();
      return jsonResponse(data, 200, request, env);
    }

    const since = Number(url.searchParams.get('since') || 0);
    const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));
    const now = Math.floor(Date.now() / 1000);

    const conditions: string[] = ['user_id = ?'];
    const bindings: unknown[] = [auth.user.id];

    if (folder && folder !== 'all') {
      conditions.push('folder = ?');
      bindings.push(folder);
    } else if (!folder && filter !== 'sent' && filter !== 'drafts') {
      if (filter !== 'search_all') {
        conditions.push("folder NOT IN ('sent', 'drafts', 'trash', 'spam')");
      }
    }

    if (since > 0) {
      conditions.push('received_at > ?');
      bindings.push(since);
    }
    if (filter === 'unread') {
      conditions.push('is_read = 0');
    } else if (filter === 'starred') {
      conditions.push('is_starred = 1');
    } else if (filter === 'important') {
      conditions.push('is_important = 1');
    } else if (filter === 'attachments') {
      conditions.push('has_attachments = 1');
    } else if (filter === 'otps' || filter === 'otp') {
      conditions.push('otp_code IS NOT NULL');
    } else if (filter === 'others') {
      conditions.push('otp_code IS NULL');
    }

    if (q) {
      conditions.push(
        "(LOWER(from_name) LIKE ? OR LOWER(from_address) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(snippet) LIKE ? OR LOWER(COALESCE(otp_code, '')) LIKE ?)",
      );
      const pattern = `%${q}%`;
      bindings.push(pattern, pattern, pattern, pattern, pattern);
    }

    let orderClause = 'ORDER BY received_at DESC';
    if (sort === 'oldest') orderClause = 'ORDER BY received_at ASC';
    else if (sort === 'unread') orderClause = 'ORDER BY is_read ASC, received_at DESC';
    else if (sort === 'attachments') orderClause = 'ORDER BY has_attachments DESC, received_at DESC';

    const sql = `SELECT * FROM emails WHERE ${conditions.join(' AND ')} ${orderClause} LIMIT ? OFFSET ?`;
    bindings.push(limit, offset);

    const rows = await env.DB.prepare(sql).bind(...bindings).all<EmailRow>();
    const list = rows.results || [];
    const attMap = await fetchAttachmentsMap(
      env.DB,
      auth.user.id,
      list.map((r) => r.id),
    );

    const [unreadRow, otpCountRow, totalInboxRow] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS cnt FROM emails WHERE user_id = ? AND folder = 'inbox' AND is_read = 0")
        .bind(auth.user.id)
        .first<{ cnt: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM otps WHERE user_id = ?')
        .bind(auth.user.id)
        .first<{ cnt: number }>(),
      env.DB.prepare("SELECT COUNT(*) AS cnt FROM emails WHERE user_id = ? AND folder NOT IN ('sent', 'drafts', 'trash', 'spam')")
        .bind(auth.user.id)
        .first<{ cnt: number }>(),
    ]);

    return jsonResponse(
      {
        emails: list.map((row) => formatEmailSummary(row, now, attMap.get(row.id) || [])),
        unreadCount: unreadRow?.cnt ?? 0,
        otpCount: otpCountRow?.cnt ?? 0,
        totalCount: totalInboxRow?.cnt ?? list.length,
        lastActiveAt: auth.user.last_active_at,
        serverTime: now,
      },
      200,
      request,
      env,
    );
  }

  // PATCH /api/v1/emails/:id/move
  const moveMatch = path.match(/^\/api\/v1\/emails\/([^/]+)\/move$/);
  if (method === 'PATCH' && moveMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);
    let body: { folder?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }
    const targetFolder = (body.folder || 'inbox').trim().slice(0, 64);

    if (auth.provider === 'gmail') {
      const msgId = decodeURIComponent(moveMatch[1]);
      const addLabelIds: string[] = [];
      const removeLabelIds: string[] = [];
      if (targetFolder === 'archive') removeLabelIds.push('INBOX');
      else if (targetFolder === 'spam') {
        addLabelIds.push('SPAM');
        removeLabelIds.push('INBOX');
      } else if (targetFolder === 'trash') {
        addLabelIds.push('TRASH');
        removeLabelIds.push('INBOX');
      } else if (targetFolder === 'inbox') {
        addLabelIds.push('INBOX');
        removeLabelIds.push('SPAM', 'TRASH');
      } else {
        addLabelIds.push(targetFolder);
      }
      await gmailFetch(auth.gmailAccount, env, `/messages/${encodeURIComponent(msgId)}/modify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addLabelIds, removeLabelIds }),
      });
      return jsonResponse({ ok: true, id: msgId, folder: targetFolder }, 200, request, env);
    }

    await env.DB.prepare('UPDATE emails SET folder = ? WHERE id = ? AND user_id = ?')
      .bind(targetFolder, moveMatch[1], auth.user.id)
      .run();
    return jsonResponse({ ok: true, id: moveMatch[1], folder: targetFolder }, 200, request, env);
  }

  // Match /api/v1/emails/:id
  const detailMatch = path.match(/^\/api\/v1\/emails\/([^/]+)$/);
  if (detailMatch) {
    const emailId = decodeURIComponent(detailMatch[1]);
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    if (auth.provider === 'gmail') {
      if (method === 'GET') {
        const r = await gmailFetch(auth.gmailAccount, env, `/messages/${encodeURIComponent(emailId)}?format=full`);
        if (!r.ok) return errorResponse('Email not found.', 404, request, env);
        const raw = (await r.json()) as GmailRawMessage;
        const detail = formatGmailMessageDetail(raw, auth.gmailAccount.email);
        const url = new URL(request.url);
        if (url.searchParams.get('markRead') !== 'false' && !detail.isRead) {
          await gmailFetch(auth.gmailAccount, env, `/messages/${encodeURIComponent(emailId)}/modify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ removeLabelIds: ['UNREAD'] }),
          });
          detail.isRead = true;
        }
        return jsonResponse({ email: detail }, 200, request, env);
      }
      if (method === 'PATCH') {
        const body = (await request.json().catch(() => ({}))) as { isRead?: boolean; isStarred?: boolean; folder?: string };
        const addLabelIds: string[] = [];
        const removeLabelIds: string[] = [];
        if (body.isRead === true) removeLabelIds.push('UNREAD');
        if (body.isRead === false) addLabelIds.push('UNREAD');
        if (body.isStarred === true) addLabelIds.push('STARRED');
        if (body.isStarred === false) removeLabelIds.push('STARRED');
        if (body.folder === 'archive') removeLabelIds.push('INBOX');
        if (body.folder === 'spam') {
          addLabelIds.push('SPAM');
          removeLabelIds.push('INBOX');
        }
        const r = await gmailFetch(auth.gmailAccount, env, `/messages/${encodeURIComponent(emailId)}/modify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ addLabelIds, removeLabelIds }),
        });
        if (!r.ok) return errorResponse('Failed to update email.', r.status, request, env);
        const updated = (await r.json()) as GmailRawMessage;
        return jsonResponse({ email: formatGmailMessageDetail(updated, auth.gmailAccount.email) }, 200, request, env);
      }
      if (method === 'DELETE') {
        await gmailFetch(auth.gmailAccount, env, `/messages/${encodeURIComponent(emailId)}/trash`, {
          method: 'POST',
        });
        return jsonResponse({ ok: true, id: emailId }, 200, request, env);
      }
      return null;
    }

    const row = await env.DB.prepare('SELECT * FROM emails WHERE id = ? AND user_id = ?')
      .bind(emailId, auth.user.id)
      .first<EmailRow>();

    if (!row) {
      return errorResponse('Email not found.', 404, request, env);
    }

    const now = Math.floor(Date.now() / 1000);
    const attMap = await fetchAttachmentsMap(env.DB, auth.user.id, [emailId]);
    const atts = attMap.get(emailId) || [];

    if (method === 'GET') {
      const url = new URL(request.url);
      const markRead = url.searchParams.get('markRead') !== 'false';
      if (markRead && row.is_read === 0) {
        await env.DB.prepare('UPDATE emails SET is_read = 1 WHERE id = ? AND user_id = ?')
          .bind(emailId, auth.user.id)
          .run();
        row.is_read = 1;
      }

      return jsonResponse(
        {
          email: {
            ...formatEmailSummary(row, now, atts),
            textBody: row.text_body,
            htmlBody: row.html_body,
          },
        },
        200,
        request,
        env,
      );
    }

    if (method === 'PATCH') {
      let body: { isRead?: boolean; isStarred?: boolean; isImportant?: boolean; folder?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }

      const nextRead = typeof body.isRead === 'boolean' ? (body.isRead ? 1 : 0) : row.is_read;
      const nextStarred = typeof body.isStarred === 'boolean' ? (body.isStarred ? 1 : 0) : row.is_starred;
      const nextImportant =
        typeof body.isImportant === 'boolean' ? (body.isImportant ? 1 : 0) : row.is_important;
      const nextFolder = typeof body.folder === 'string' && body.folder.trim() ? body.folder.trim() : row.folder;

      await env.DB.prepare(
        'UPDATE emails SET is_read = ?, is_starred = ?, is_important = ?, folder = ? WHERE id = ? AND user_id = ?',
      )
        .bind(nextRead, nextStarred, nextImportant, nextFolder, emailId, auth.user.id)
        .run();

      row.is_read = nextRead;
      row.is_starred = nextStarred;
      row.is_important = nextImportant;
      row.folder = nextFolder;
      return jsonResponse({ email: formatEmailSummary(row, now, atts) }, 200, request, env);
    }

    if (method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM attachments WHERE email_id = ? AND user_id = ?').bind(emailId, auth.user.id),
        env.DB.prepare('DELETE FROM otps WHERE email_id = ? AND user_id = ?').bind(emailId, auth.user.id),
        env.DB.prepare('DELETE FROM emails WHERE id = ? AND user_id = ?').bind(emailId, auth.user.id),
      ]);
      return jsonResponse({ ok: true, id: emailId }, 200, request, env);
    }
  }

  return null;
}
