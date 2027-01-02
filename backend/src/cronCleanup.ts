import type { Env } from './types';

/**
 * Non-destructive housekeeping ONLY.
 * Users, emails, attachments, and OTPs are 100% permanent and are NEVER auto-deleted.
 */
export async function runScheduledCleanup(env: Env): Promise<{
  expiredSessionsDeleted: number;
  expiredOAuthCodesDeleted: number;
}> {
  const now = Math.floor(Date.now() / 1000);

  const sessionRes = await env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?')
    .bind(now)
    .run();
  const oauthCodeRes = await env.DB.prepare('DELETE FROM gmail_oauth_codes WHERE expires_at <= ?')
    .bind(now)
    .run();

  const summary = {
    expiredSessionsDeleted: sessionRes.meta.changes ?? 0,
    expiredOAuthCodesDeleted: oauthCodeRes.meta.changes ?? 0,
  };

  console.log(JSON.stringify({ event: 'cron_housekeeping_complete', timestamp: now, ...summary }));
  return summary;
}
