import type { Env } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';

export async function handlePushRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  if (method === 'POST' && path === '/api/v1/push/register') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    if (auth.provider === 'gmail') {
      return jsonResponse({ ok: true }, 200, request, env);
    }

    let body: { platform?: string; token?: string; subscription?: unknown };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const platform = body.platform === 'web' ? 'web' : 'android';
    const tokenOrEndpoint = (body.token || '').trim();
    if (!tokenOrEndpoint) {
      return errorResponse('token is required.', 400, request, env);
    }

    const now = Math.floor(Date.now() / 1000);
    const existing = await env.DB.prepare(
      'SELECT id FROM push_tokens WHERE user_id = ? AND token_or_endpoint = ?',
    )
      .bind(auth.user.id, tokenOrEndpoint)
      .first<{ id: string }>();

    const subJson = body.subscription ? JSON.stringify(body.subscription).slice(0, 4096) : null;

    if (existing) {
      await env.DB.prepare(
        'UPDATE push_tokens SET updated_at = ?, subscription_json = ? WHERE id = ?',
      )
        .bind(now, subJson, existing.id)
        .run();
      return jsonResponse({ ok: true, id: existing.id }, 200, request, env);
    }

    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO push_tokens (id, user_id, platform, token_or_endpoint, subscription_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(id, auth.user.id, platform, tokenOrEndpoint.slice(0, 1024), subJson, now, now)
      .run();

    return jsonResponse({ ok: true, id }, 201, request, env);
  }

  if (method === 'POST' && path === '/api/v1/push/unregister') {
    const auth = await authenticateRequest(request, env, { touch: false });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    if (auth.provider === 'gmail') {
      return jsonResponse({ ok: true }, 200, request, env);
    }
    let body: { token?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }
    if (body.token) {
      await env.DB.prepare('DELETE FROM push_tokens WHERE user_id = ? AND token_or_endpoint = ?')
        .bind(auth.user.id, body.token)
        .run();
    }
    return jsonResponse({ ok: true }, 200, request, env);
  }

  if (method === 'POST' && path === '/api/v1/push/test') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    const cnt =
      auth.provider === 'itsalok'
        ? (
            await env.DB.prepare('SELECT COUNT(*) AS cnt FROM push_tokens WHERE user_id = ?')
              .bind(auth.user.id)
              .first<{ cnt: number }>()
          )?.cnt ?? 0
        : 0;

    return jsonResponse(
      {
        ok: true,
        registeredChannels: cnt,
        realtimeMode: 'sse+workmanager',
        sampleOtp: '482910',
      },
      200,
      request,
      env,
    );
  }

  return null;
}
