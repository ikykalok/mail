import type { Env, UserRow } from '../types';

export function getInactivityTtl(env: Env): number {
  const n = Number(env.INACTIVITY_TTL_SECONDS || 604800);
  return Number.isFinite(n) && n > 0 ? n : 604800;
}

export function getOtpTtl(env: Env): number {
  const n = Number(env.OTP_TTL_SECONDS || 432000);
  return Number.isFinite(n) && n > 0 ? n : 432000;
}

export function currentDayKey(epochSec: number): string {
  return new Date(epochSec * 1000).toISOString().slice(0, 10);
}

export async function purgeUserAccount(db: D1Database, userId: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM attachments WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM otps WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM emails WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM folders WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM tasks WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM calendar_events WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM push_tokens WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM activity_days WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM users WHERE id = ?').bind(userId),
  ]);
}

export async function isUserExpired(user: UserRow, env: Env, now: number): Promise<boolean> {
  const ttl = getInactivityTtl(env);
  return now - user.last_active_at >= ttl;
}

export async function touchUserActivity(
  db: D1Database,
  userId: string,
  now = Math.floor(Date.now() / 1000),
): Promise<number> {
  const dayKey = currentDayKey(now);
  await db.batch([
    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').bind(now, userId),
    db.prepare('INSERT OR IGNORE INTO activity_days (user_id, day_key) VALUES (?, ?)').bind(userId, dayKey),
  ]);
  return now;
}

export async function seedDefaultFolders(db: D1Database, userId: string, now: number): Promise<void> {
  const starter = [
    { name: 'OTPs', icon: 'key', order: 0 },
    { name: 'Personal', icon: 'user', order: 1 },
    { name: 'Work', icon: 'briefcase', order: 2 },
    { name: 'Important', icon: 'star', order: 3 },
  ];
  await db.batch(
    starter.map((f) =>
      db
        .prepare(
          'INSERT INTO folders (id, user_id, name, icon, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .bind(crypto.randomUUID(), userId, f.name, f.icon, f.order, now),
    ),
  );
}

export function toPublicUser(user: UserRow, env: Env, now = Math.floor(Date.now() / 1000)) {
  const ttl = getInactivityTtl(env);
  const expiresAt = user.last_active_at + ttl;
  const remainingSeconds = Math.max(0, expiresAt - now);
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    email: user.email,
    createdAt: user.created_at,
    lastActiveAt: user.last_active_at,
    expiresAt,
    remainingSeconds,
    totalReceived: user.total_received,
    trackersBlocked: user.trackers_blocked,
  };
}
