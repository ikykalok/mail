import type { AttachmentFullRow, AttachmentMetaRow, EmailRow, Env } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { corsHeaders, errorResponse, jsonResponse } from '../lib/validation';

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
  now: number,
  attachments: AttachmentMetaRow[] = [],
) {
  const otpValid = row.otp_code && row.otp_expires_at && row.otp_expires_at > now;
  return {
    id: row.id,
    fromName: row.from_name,
    fromAddress: row.from_address,
    toAddress: row.to_address,
    toAddresses: row.to_addresses || row.to_address,
    ccAddresses: row.cc_addresses,
    subject: row.subject,
    snippet: row.snippet,
    otpCode: otpValid ? row.otp_code : null,
    verificationUrl: row.verification_url,
    otpExpiresAt: otpValid ? row.otp_expires_at : null,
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

  // GET /api/v1/attachments/:id (download real attachment)
  const attMatch = path.match(/^\/api\/v1\/attachments\/([a-zA-Z0-9-]+)$/);
  if (method === 'GET' && attMatch) {
    const auth = await authenticateRequest(request, env, { allowQueryToken: true, touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    const row = await env.DB.prepare(
      'SELECT * FROM attachments WHERE id = ? AND user_id = ?',
    )
      .bind(attMatch[1], auth.user.id)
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

  // GET /api/v1/emails/stream (SSE realtime inbox updates)
  if (method === 'GET' && path === '/api/v1/emails/stream') {
    const auth = await authenticateRequest(request, env, { allowQueryToken: true, touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }

    const url = new URL(request.url);
    let lastSeen = Number(url.searchParams.get('since') || 0);
    if (!Number.isFinite(lastSeen) || lastSeen <= 0) {
      lastSeen = Math.floor(Date.now() / 1000) - 5;
    }

    const encoder = new TextEncoder();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();

    const streamWork = async () => {
      try {
        await writer.write(encoder.encode('retry: 1500\n\n'));
        await writer.write(
          encoder.encode(`event: connected\ndata: ${JSON.stringify({ email: auth.user.email, lastSeen })}\n\n`),
        );

        const maxIterations = 16;
        for (let i = 0; i < maxIterations; i++) {
          if (request.signal.aborted) break;

          const now = Math.floor(Date.now() / 1000);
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

          await new Promise((resolve) => setTimeout(resolve, 1500));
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
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }

    const url = new URL(request.url);
    const filter = (url.searchParams.get('filter') || 'all').toLowerCase();
    const folder = (url.searchParams.get('folder') || '').trim();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const sort = (url.searchParams.get('sort') || 'newest').toLowerCase();
    const since = Number(url.searchParams.get('since') || 0);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 60)));
    const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));
    const now = Math.floor(Date.now() / 1000);

    const conditions: string[] = ['user_id = ?'];
    const bindings: unknown[] = [auth.user.id];

    if (folder && folder !== 'all') {
      conditions.push('folder = ?');
      bindings.push(folder);
    } else if (!folder && filter !== 'sent' && filter !== 'drafts') {
      // Default inbox view excludes sent/drafts/trash/spam unless explicitly searching all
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
    } else if (filter === 'otps') {
      conditions.push('otp_code IS NOT NULL AND otp_expires_at > ?');
      bindings.push(now);
    } else if (filter === 'others') {
      conditions.push('(otp_code IS NULL OR otp_expires_at <= ?)');
      bindings.push(now);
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
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM otps WHERE user_id = ? AND expires_at > ?')
        .bind(auth.user.id, now)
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
  const moveMatch = path.match(/^\/api\/v1\/emails\/([a-zA-Z0-9-]+)\/move$/);
  if (method === 'PATCH' && moveMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    let body: { folder?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }
    const targetFolder = (body.folder || 'inbox').trim().slice(0, 64);
    await env.DB.prepare('UPDATE emails SET folder = ? WHERE id = ? AND user_id = ?')
      .bind(targetFolder, moveMatch[1], auth.user.id)
      .run();
    return jsonResponse({ ok: true, id: moveMatch[1], folder: targetFolder }, 200, request, env);
  }

  // Match /api/v1/emails/:id
  const detailMatch = path.match(/^\/api\/v1\/emails\/([a-zA-Z0-9-]+)$/);
  if (detailMatch) {
    const emailId = detailMatch[1];
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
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
