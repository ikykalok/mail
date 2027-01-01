import type { EmailRow, Env } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { corsHeaders, errorResponse, jsonResponse } from '../lib/validation';

function formatEmailSummary(row: EmailRow, now: number) {
  const otpValid = row.otp_code && row.otp_expires_at && row.otp_expires_at > now;
  return {
    id: row.id,
    fromName: row.from_name,
    fromAddress: row.from_address,
    toAddress: row.to_address,
    subject: row.subject,
    snippet: row.snippet,
    otpCode: otpValid ? row.otp_code : null,
    verificationUrl: otpValid ? row.verification_url : row.verification_url,
    otpExpiresAt: otpValid ? row.otp_expires_at : null,
    trackersBlocked: row.trackers_blocked,
    hasExternalImages: row.has_external_images === 1,
    isRead: row.is_read === 1,
    isStarred: row.is_starred === 1,
    receivedAt: row.received_at,
  };
}

export async function handleInboxRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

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

        const maxIterations = 16; // ~24 seconds per SSE connection before clean reconnect
        for (let i = 0; i < maxIterations; i++) {
          if (request.signal.aborted) break;

          const now = Math.floor(Date.now() / 1000);
          const rows = await env.DB.prepare(
            `SELECT * FROM emails WHERE user_id = ? AND received_at > ? ORDER BY received_at ASC LIMIT 20`,
          )
            .bind(auth.user.id, lastSeen)
            .all<EmailRow>();

          const items = rows.results || [];
          if (items.length > 0) {
            for (const row of items) {
              if (row.received_at > lastSeen) {
                lastSeen = row.received_at;
              }
              const payload = formatEmailSummary(row, now);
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

    // Kick off async pump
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
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const since = Number(url.searchParams.get('since') || 0);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
    const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));
    const now = Math.floor(Date.now() / 1000);

    const conditions: string[] = ['user_id = ?'];
    const bindings: unknown[] = [auth.user.id];

    if (since > 0) {
      conditions.push('received_at > ?');
      bindings.push(since);
    }
    if (filter === 'unread') {
      conditions.push('is_read = 0');
    } else if (filter === 'starred') {
      conditions.push('is_starred = 1');
    } else if (filter === 'otps') {
      conditions.push('otp_code IS NOT NULL AND otp_expires_at > ?');
      bindings.push(now);
    }

    if (q) {
      conditions.push(
        '(LOWER(from_name) LIKE ? OR LOWER(from_address) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(snippet) LIKE ? OR LOWER(COALESCE(otp_code, \'\')) LIKE ?)',
      );
      const pattern = `%${q}%`;
      bindings.push(pattern, pattern, pattern, pattern, pattern);
    }

    const sql = `SELECT * FROM emails WHERE ${conditions.join(' AND ')} ORDER BY received_at DESC LIMIT ? OFFSET ?`;
    bindings.push(limit, offset);

    const rows = await env.DB.prepare(sql).bind(...bindings).all<EmailRow>();
    const unreadRow = await env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM emails WHERE user_id = ? AND is_read = 0',
    )
      .bind(auth.user.id)
      .first<{ cnt: number }>();

    return jsonResponse(
      {
        emails: (rows.results || []).map((row) => formatEmailSummary(row, now)),
        unreadCount: unreadRow?.cnt ?? 0,
        lastActiveAt: auth.user.last_active_at,
        serverTime: now,
      },
      200,
      request,
      env,
    );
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
            ...formatEmailSummary(row, now),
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
      let body: { isRead?: boolean; isStarred?: boolean };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }

      const nextRead = typeof body.isRead === 'boolean' ? (body.isRead ? 1 : 0) : row.is_read;
      const nextStarred = typeof body.isStarred === 'boolean' ? (body.isStarred ? 1 : 0) : row.is_starred;

      await env.DB.prepare('UPDATE emails SET is_read = ?, is_starred = ? WHERE id = ? AND user_id = ?')
        .bind(nextRead, nextStarred, emailId, auth.user.id)
        .run();

      row.is_read = nextRead;
      row.is_starred = nextStarred;
      return jsonResponse({ email: formatEmailSummary(row, now) }, 200, request, env);
    }

    if (method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM otps WHERE email_id = ? AND user_id = ?').bind(emailId, auth.user.id),
        env.DB.prepare('DELETE FROM emails WHERE id = ? AND user_id = ?').bind(emailId, auth.user.id),
      ]);
      return jsonResponse({ ok: true, id: emailId }, 200, request, env);
    }
  }

  return null;
}
