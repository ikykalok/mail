import type { Env, GmailAccountRow, UserRow } from '../types';

export function currentDayKey(epochSec: number): string {
  return new Date(epochSec * 1000).toISOString().slice(0, 10);
}

/**
 * Explicitly triggered ONLY when the user manually deletes their own account.
 * Accounts, emails, and OTPs never auto-expire.
 */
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

/**
 * Accounts are 100% permanent; never auto-expired.
 */
export async function isUserExpired(_user: UserRow, _env: Env, _now: number): Promise<boolean> {
  return false;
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

export function toPublicUser(user: UserRow, _env: Env, _now = Math.floor(Date.now() / 1000)) {
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    email: user.email,
    provider: 'itsalok' as const,
    avatarUrl: null as string | null,
    retentionPolicy: 'permanent' as const,
    createdAt: user.created_at,
    lastActiveAt: user.last_active_at,
    expiresAt: 0,
    remainingSeconds: 0,
    totalReceived: user.total_received,
    trackersBlocked: user.trackers_blocked,
  };
}

export function toPublicGmailUser(acc: GmailAccountRow) {
  return {
    id: acc.id,
    fullName: acc.display_name,
    username: acc.email.split('@')[0] || acc.email,
    email: acc.email,
    provider: 'gmail' as const,
    avatarUrl: acc.avatar_url,
    retentionPolicy: 'permanent' as const,
    createdAt: acc.created_at,
    lastActiveAt: acc.updated_at,
    expiresAt: 0,
    remainingSeconds: 0,
    totalReceived: 0,
    trackersBlocked: 0,
  };
}
