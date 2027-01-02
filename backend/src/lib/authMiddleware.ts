import type { Env, GmailAccountRow, UserRow } from '../types';
import { verifyJwt } from './crypto';
import { touchUserActivity } from './activity';

export type AuthContext =
  | {
      provider: 'itsalok';
      user: UserRow;
      sessionId: string;
    }
  | {
      provider: 'gmail';
      gmailAccount: GmailAccountRow;
      sessionId: string;
    };

export async function authenticateRequest(
  request: Request,
  env: Env,
  options: { allowQueryToken?: boolean; touch?: boolean; forceTouch?: boolean } = {},
): Promise<AuthContext | null> {
  const { allowQueryToken = false, touch = true, forceTouch = false } = options;
  let token = '';

  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (allowQueryToken) {
    const url = new URL(request.url);
    token = (url.searchParams.get('token') || '').trim();
  }

  if (!token) return null;

  const payload = await verifyJwt(token, env.JWT_SECRET);
  if (!payload) return null;

  const now = Math.floor(Date.now() / 1000);

  if (payload.provider === 'gmail') {
    const gmailAccount = await env.DB.prepare('SELECT * FROM gmail_accounts WHERE id = ?')
      .bind(payload.sub)
      .first<GmailAccountRow>();
    if (!gmailAccount) return null;
    return {
      provider: 'gmail',
      gmailAccount,
      sessionId: payload.jti,
    };
  }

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

  // Track informational activity timestamp (throttled every 5 min); never deletes users
  if (forceTouch || (touch && now - user.last_active_at >= 300)) {
    await touchUserActivity(env.DB, user.id, now);
    user.last_active_at = now;
  }

  return { provider: 'itsalok', user, sessionId: session.id };
}
