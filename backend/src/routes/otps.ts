import type { Env, OtpRow } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';

export async function handleOtpRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // GET /api/v1/otps
  if (method === 'GET' && path === '/api/v1/otps') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }

    const now = Math.floor(Date.now() / 1000);
    const rows = await env.DB.prepare(
      `SELECT * FROM otps WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 100`,
    )
      .bind(auth.user.id, now)
      .all<OtpRow>();

    return jsonResponse(
      {
        otps: (rows.results || []).map((row) => ({
          id: row.id,
          emailId: row.email_id,
          code: row.code,
          verificationUrl: row.verification_url,
          senderName: row.sender_name,
          senderAddress: row.sender_address,
          subject: row.subject,
          createdAt: row.created_at,
          expiresAt: row.expires_at,
          remainingSeconds: Math.max(0, row.expires_at - now),
        })),
        serverTime: now,
      },
      200,
      request,
      env,
    );
  }

  // DELETE /api/v1/otps/:id
  const match = path.match(/^\/api\/v1\/otps\/([a-zA-Z0-9-]+)$/);
  if (method === 'DELETE' && match) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    const otpId = match[1];
    await env.DB.prepare('DELETE FROM otps WHERE id = ? AND user_id = ?')
      .bind(otpId, auth.user.id)
      .run();
    return jsonResponse({ ok: true, id: otpId }, 200, request, env);
  }

  return null;
}
