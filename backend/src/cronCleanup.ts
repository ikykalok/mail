import type { Env } from './types';
import { getInactivityTtl, purgeUserAccount } from './lib/activity';

export async function runScheduledCleanup(env: Env): Promise<{
  expiredOtpsDeleted: number;
  expiredOtpEmailsDeleted: number;
  oldEmailsDeleted: number;
  inactiveUsersRecycled: number;
  expiredSessionsDeleted: number;
}> {
  const now = Math.floor(Date.now() / 1000);
  const inactivityCutoff = now - getInactivityTtl(env);
  const oldEmailCutoff = now - 30 * 86400;

  // 1. Purge 5-day expired OTPs and OTP-tagged emails
  const otpRes = await env.DB.prepare('DELETE FROM otps WHERE expires_at <= ?').bind(now).run();
  const otpEmailRes = await env.DB.prepare(
    'DELETE FROM emails WHERE otp_expires_at IS NOT NULL AND otp_expires_at <= ?',
  )
    .bind(now)
    .run();

  // 2. Purge non-OTP emails older than 30 days
  const oldEmailRes = await env.DB.prepare('DELETE FROM emails WHERE received_at <= ?')
    .bind(oldEmailCutoff)
    .run();

  // 3. Purge expired sessions
  const sessionRes = await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?')
    .bind(now)
    .run();

  // 4. Purge users inactive for >= 7 days and recycle their @itsalok.in handles
  const inactiveUsers = await env.DB.prepare('SELECT id FROM users WHERE last_active_at <= ?')
    .bind(inactivityCutoff)
    .all<{ id: string }>();

  let recycledCount = 0;
  for (const row of inactiveUsers.results || []) {
    await purgeUserAccount(env.DB, row.id);
    recycledCount++;
  }

  const summary = {
    expiredOtpsDeleted: otpRes.meta.changes ?? 0,
    expiredOtpEmailsDeleted: otpEmailRes.meta.changes ?? 0,
    oldEmailsDeleted: oldEmailRes.meta.changes ?? 0,
    inactiveUsersRecycled: recycledCount,
    expiredSessionsDeleted: sessionRes.meta.changes ?? 0,
  };

  console.log(JSON.stringify({ event: 'cron_cleanup_complete', timestamp: now, ...summary }));
  return summary;
}
