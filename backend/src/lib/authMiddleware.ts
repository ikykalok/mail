import type { AuthContext, Env, UserRow } from '../types';
import { verifyJwt } from './crypto';
import { isUserExpired, purgeUserAccount, touchUserActivity } from './activity';

const ACTIVITY_THROTTLE_SECONDS = 300; // 5 minutes

export async function authenticateRequest(
  request: Request,
  env: Env,
  options: { allowQueryToken?: boolean; touch?: boolean; forceTouch?: boolean } = {},
): Promise<AuthContext | null> {
  let token = '';
  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (options.allowQueryToken) {
    const url = new URL(request.url);
    token = (url.searchParams.get('token') || '').trim();
  }

  if (!token) return null;

  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (!payload) return null;

  const now = Math.floor(Date.now() / 1000);
  const session = await env.DB.prepare(
    'SELECT id, user_id, expires_at FROM sessions WHERE id = ? AND user_id = ?',
  )
    .bind(payload.jti, payload.sub)
    .first<{ id: string; user_id: string; expires_at: number }>();

  if (!session || session.expires_at <= now) {
    return null;
  }

  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
    .bind(payload.sub)
    .first<UserRow>();

  if (!user) return null;

  if (await isUserExpired(user, env, now)) {
    await purgeUserAccount(env.DB, user.id);
    return null;
  }

  // Silent automatic activity refresh (throttled to once every 5 minutes unless forced)
  if (options.touch !== false) {
    if (options.forceTouch || now - user.last_active_at >= ACTIVITY_THROTTLE_SECONDS) {
      const updatedAt = await touchUserActivity(env.DB, user.id, now);
      user.last_active_at = updatedAt;
    }
  }

  return { user, sessionId: session.id };
}
