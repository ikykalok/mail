import type { Env, OtpRow } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';

export async function handleOtpRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // GET /api/v1/otps (permanent storage — returns all saved OTPs)
  if (method === 'GET' && path === '/api/v1/otps') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }

    const now = Math.floor(Date.now() / 1000);

    if (auth.provider === 'gmail') {
      const rows = await env.DB.prepare(
        'SELECT * FROM gmail_otps WHERE gmail_account_id = ? ORDER BY created_at DESC LIMIT 100',
      )
        .bind(auth.gmailAccount.id)
        .all<{
          id: string;
          email_id: string;
          code: string;
          verification_url: string | null;
          sender_name: string;
          sender_address: string;
          subject: string;
          created_at: number;
        }>();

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
            expiresAt: 0,
            remainingSeconds: 0,
          })),
          serverTime: now,
          retentionPolicy: 'permanent',
        },
        200,
        request,
        env,
      );
    }

    const rows = await env.DB.prepare(
      'SELECT * FROM otps WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
    )
      .bind(auth.user.id)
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
          expiresAt: 0,
          remainingSeconds: 0,
        })),
        serverTime: now,
        retentionPolicy: 'permanent',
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
    if (auth.provider === 'gmail') {
      await env.DB.prepare('DELETE FROM gmail_otps WHERE id = ? AND gmail_account_id = ?')
        .bind(otpId, auth.gmailAccount.id)
        .run();
    } else {
      await env.DB.prepare('DELETE FROM otps WHERE id = ? AND user_id = ?')
        .bind(otpId, auth.user.id)
        .run();
    }
    return jsonResponse({ ok: true, id: otpId }, 200, request, env);
  }

  return null;
}
