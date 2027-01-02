import type { Env, GmailAccountRow, UserRow } from '../types';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from '../lib/crypto';
import { errorResponse, jsonResponse, normalizeUsername, validateUsername } from '../lib/validation';
import {
  currentDayKey,
  purgeUserAccount,
  seedDefaultFolders,
  toPublicGmailUser,
  toPublicUser,
  touchUserActivity,
} from '../lib/activity';
import { authenticateRequest } from '../lib/authMiddleware';
import { gmailFetch } from '../lib/gmailApi';

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 180; // 180 days persistent session

export async function handleAuthRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // GET /api/v1/auth/check-username?username=...
  if (method === 'GET' && path === '/api/v1/auth/check-username') {
    const url = new URL(request.url);
    const raw = url.searchParams.get('username') || '';
    const check = validateUsername(raw);
    if (!check.valid) {
      return jsonResponse(
        {
          available: false,
          username: check.username,
          email: `${check.username}@${env.EMAIL_DOMAIN}`,
          reason: check.reason,
        },
        200,
        request,
        env,
      );
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ?')
      .bind(check.username)
      .first<{ id: string }>();

    if (existing) {
      return jsonResponse(
        {
          available: false,
          username: check.username,
          email: `${check.username}@${env.EMAIL_DOMAIN}`,
          reason: 'Taken — try another handle.',
        },
        200,
        request,
        env,
      );
    }

    return jsonResponse(
      {
        available: true,
        username: check.username,
        email: `${check.username}@${env.EMAIL_DOMAIN}`,
      },
      200,
      request,
      env,
    );
  }

  // POST /api/v1/auth/signup
  if (method === 'POST' && path === '/api/v1/auth/signup') {
    let body: { fullName?: string; username?: string; password?: string; deviceName?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const fullName = (body.fullName || '').trim();
    const password = body.password || '';
    const check = validateUsername(body.username || '');

    if (fullName.length < 2 || fullName.length > 60) {
      return errorResponse('Full name must be between 2 and 60 characters.', 400, request, env);
    }
    if (!check.valid) {
      return errorResponse(check.reason || 'Invalid username.', 400, request, env);
    }
    if (password.length < 6 || password.length > 128) {
      return errorResponse('Password must be at least 6 characters.', 400, request, env);
    }

    const now = Math.floor(Date.now() / 1000);
    const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ?')
      .bind(check.username)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse('That @itsalok.in username is already taken.', 409, request, env, 'USERNAME_TAKEN');
    }

    const userId = crypto.randomUUID();
    const sessionId = crypto.randomUUID();
    const email = `${check.username}@${env.EMAIL_DOMAIN}`;
    const passwordHash = await hashPassword(password);
    const dayKey = currentDayKey(now);

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, full_name, username, email, password_hash, created_at, last_active_at, total_received, trackers_blocked)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
      ).bind(userId, fullName, check.username, email, passwordHash, now, now),
      env.DB.prepare(
        `INSERT INTO sessions (id, user_id, device_name, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?)`,
      ).bind(sessionId, userId, (body.deviceName || 'client').slice(0, 64), now, now + SESSION_TTL_SECONDS),
      env.DB.prepare('INSERT OR IGNORE INTO activity_days (user_id, day_key) VALUES (?, ?)').bind(
        userId,
        dayKey,
      ),
    ]);

    await seedDefaultFolders(env.DB, userId, now);

    const token = await signJwt(
      { sub: userId, jti: sessionId, email, provider: 'itsalok' },
      env.JWT_SECRET,
      SESSION_TTL_SECONDS,
    );

    const userRow: UserRow = {
      id: userId,
      full_name: fullName,
      username: check.username,
      email,
      password_hash: passwordHash,
      created_at: now,
      last_active_at: now,
      total_received: 0,
      trackers_blocked: 0,
    };

    return jsonResponse(
      {
        token,
        user: toPublicUser(userRow, env, now),
        activityDays: [dayKey],
      },
      201,
      request,
      env,
    );
  }

  // POST /api/v1/auth/login
  if (method === 'POST' && path === '/api/v1/auth/login') {
    let body: { identifier?: string; username?: string; password?: string; deviceName?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const rawIdentifier = body.identifier || body.username || '';
    const username = normalizeUsername(rawIdentifier);
    const password = body.password || '';

    if (!username || !password) {
      return errorResponse('Username and password are required.', 400, request, env);
    }

    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
      .bind(username)
      .first<UserRow>();

    if (!user) {
      return errorResponse('Invalid username or password.', 401, request, env, 'INVALID_CREDENTIALS');
    }

    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      return errorResponse('Invalid username or password.', 401, request, env, 'INVALID_CREDENTIALS');
    }

    const now = Math.floor(Date.now() / 1000);
    const sessionId = crypto.randomUUID();
    const dayKey = currentDayKey(now);

    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO sessions (id, user_id, device_name, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
      ).bind(sessionId, user.id, (body.deviceName || 'client').slice(0, 64), now, now + SESSION_TTL_SECONDS),
      env.DB.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').bind(now, user.id),
      env.DB.prepare('INSERT OR IGNORE INTO activity_days (user_id, day_key) VALUES (?, ?)').bind(
        user.id,
        dayKey,
      ),
    ]);

    user.last_active_at = now;
    const token = await signJwt(
      { sub: user.id, jti: sessionId, email: user.email, provider: 'itsalok' },
      env.JWT_SECRET,
      SESSION_TTL_SECONDS,
    );

    const daysResult = await env.DB.prepare(
      'SELECT day_key FROM activity_days WHERE user_id = ? ORDER BY day_key DESC LIMIT 14',
    )
      .bind(user.id)
      .all<{ day_key: string }>();

    return jsonResponse(
      {
        token,
        user: toPublicUser(user, env, now),
        activityDays: (daysResult.results || []).map((r) => r.day_key),
      },
      200,
      request,
      env,
    );
  }

  // POST /api/v1/auth/logout
  if (method === 'POST' && path === '/api/v1/auth/logout') {
    const auth = await authenticateRequest(request, env, { touch: false });
    if (auth && auth.provider === 'itsalok') {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(auth.sessionId).run();
    }
    return jsonResponse({ ok: true }, 200, request, env);
  }

  // GET /api/v1/auth/me (works seamlessly for BOTH @itsalok.in & Gmail accounts)
  if (method === 'GET' && path === '/api/v1/auth/me') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }

    if (auth.provider === 'gmail') {
      const lblRes = await gmailFetch(auth.gmailAccount, env, '/labels/INBOX').catch(() => null);
      const lbl =
        lblRes && lblRes.ok
          ? ((await lblRes.json()) as { messagesUnread?: number; messagesTotal?: number })
          : {};
      const otpRow = await env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM gmail_otps WHERE gmail_account_id = ?',
      )
        .bind(auth.gmailAccount.id)
        .first<{ cnt: number }>();

      return jsonResponse(
        {
          user: toPublicGmailUser(auth.gmailAccount),
          stats: {
            unreadCount: lbl.messagesUnread ?? 0,
            activeOtpCount: otpRow?.cnt ?? 0,
            totalReceived: lbl.messagesTotal ?? 0,
            trackersBlocked: 0,
          },
          activityDays: [],
          retentionPolicy: 'permanent',
        },
        200,
        request,
        env,
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const [unreadRow, otpRow, daysResult] = await Promise.all([
      env.DB.prepare("SELECT COUNT(*) AS cnt FROM emails WHERE user_id = ? AND folder = 'inbox' AND is_read = 0")
        .bind(auth.user.id)
        .first<{ cnt: number }>(),
      env.DB.prepare('SELECT COUNT(*) AS cnt FROM otps WHERE user_id = ?')
        .bind(auth.user.id)
        .first<{ cnt: number }>(),
      env.DB.prepare('SELECT day_key FROM activity_days WHERE user_id = ? ORDER BY day_key DESC LIMIT 14')
        .bind(auth.user.id)
        .all<{ day_key: string }>(),
    ]);

    return jsonResponse(
      {
        user: toPublicUser(auth.user, env, now),
        stats: {
          unreadCount: unreadRow?.cnt ?? 0,
          activeOtpCount: otpRow?.cnt ?? 0,
          totalReceived: auth.user.total_received,
          trackersBlocked: auth.user.trackers_blocked,
        },
        activityDays: (daysResult.results || []).map((r) => r.day_key),
        retentionPolicy: 'permanent',
      },
      200,
      request,
      env,
    );
  }

  // POST /api/v1/heartbeat or /api/v1/auth/heartbeat (informational only; permanent retention)
  if (method === 'POST' && (path === '/api/v1/heartbeat' || path === '/api/v1/auth/heartbeat')) {
    const auth = await authenticateRequest(request, env, { touch: false });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    if (auth.provider === 'gmail') {
      return jsonResponse(
        { ok: true, user: toPublicGmailUser(auth.gmailAccount), retentionPolicy: 'permanent' },
        200,
        request,
        env,
      );
    }
    const now = Math.floor(Date.now() / 1000);
    await touchUserActivity(env.DB, auth.user.id, now);
    auth.user.last_active_at = now;
    return jsonResponse(
      {
        ok: true,
        user: toPublicUser(auth.user, env, now),
        retentionPolicy: 'permanent',
        activityDays: [currentDayKey(now)],
      },
      200,
      request,
      env,
    );
  }

  // POST /api/v1/auth/batch-heartbeat (validates sessions silently; never expires accounts)
  if (method === 'POST' && path === '/api/v1/auth/batch-heartbeat') {
    let body: { tokens?: string[] };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const tokens = Array.isArray(body.tokens) ? body.tokens.slice(0, 30) : [];
    const now = Math.floor(Date.now() / 1000);
    let refreshedCount = 0;

    for (const rawToken of tokens) {
      if (typeof rawToken !== 'string' || !rawToken.trim()) continue;
      const payload = await verifyJwt(rawToken.trim(), env.JWT_SECRET);
      if (!payload) continue;

      if (payload.provider === 'gmail') {
        const gAcc = await env.DB.prepare('SELECT id FROM gmail_accounts WHERE id = ?')
          .bind(payload.sub)
          .first<{ id: string }>();
        if (gAcc) refreshedCount++;
        continue;
      }

      const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
        .bind(payload.sub)
        .first<UserRow>();
      if (!user) continue;

      if (now - user.last_active_at >= 300) {
        await touchUserActivity(env.DB, user.id, now);
      }
      refreshedCount++;
    }

    return jsonResponse({ ok: true, refreshedCount, expiredEmails: [], retentionPolicy: 'permanent' }, 200, request, env);
  }

  // DELETE /api/v1/auth/account (manual user deletion / disconnect)
  if (method === 'DELETE' && path === '/api/v1/auth/account') {
    const auth = await authenticateRequest(request, env, { touch: false });
    if (!auth) {
      return errorResponse('Unauthorized', 401, request, env);
    }
    if (auth.provider === 'gmail') {
      await env.DB.prepare('DELETE FROM gmail_accounts WHERE id = ?')
        .bind(auth.gmailAccount.id)
        .run();
      return jsonResponse(
        { ok: true, message: `${auth.gmailAccount.email} has been disconnected from My Mail.` },
        200,
        request,
        env,
      );
    }
    await purgeUserAccount(env.DB, auth.user.id);
    return jsonResponse(
      { ok: true, message: `${auth.user.email} has been permanently deleted.` },
      200,
      request,
      env,
    );
  }

  return null;
}
