import PostalMime from 'postal-mime';
import type { Env, UserRow } from './types';
import { extractOtpAndLinks } from './lib/otpExtractor';
import { getOtpTtl, isUserExpired, purgeUserAccount } from './lib/activity';

const MAX_TEXT_CHARS = 120_000;
const MAX_HTML_CHARS = 220_000;

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  const addr = match ? match[1] : raw;
  return addr.trim().toLowerCase();
}

function makeSnippet(subject: string, text: string, html: string | null): string {
  const source =
    text.trim() ||
    (html ? html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '') ||
    subject;
  return source.replace(/\s+/g, ' ').trim().slice(0, 160);
}

export async function handleIncomingEmail(
  message: ForwardableEmailMessage,
  env: Env,
): Promise<void> {
  const toAddress = extractEmailAddress(message.to);
  const now = Math.floor(Date.now() / 1000);

  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
    .bind(toAddress)
    .first<UserRow>();

  if (!user) {
    message.setReject(`550 5.1.1 Mailbox <${toAddress}> does not exist.`);
    return;
  }

  if (await isUserExpired(user, env, now)) {
    await purgeUserAccount(env.DB, user.id);
    message.setReject(`550 5.1.1 Mailbox <${toAddress}> has expired due to inactivity.`);
    return;
  }

  // Buffer raw stream once (single-use stream)
  const rawBuffer = await new Response(message.raw).arrayBuffer();
  const parsed = await PostalMime.parse(rawBuffer);

  const fromAddress = parsed.from?.address?.toLowerCase() || extractEmailAddress(message.from);
  const fromName = (parsed.from?.name || fromAddress.split('@')[0] || 'Sender').slice(0, 120);
  const subject = (parsed.subject || '(No Subject)').slice(0, 300);

  let textBody = (parsed.text || '').slice(0, MAX_TEXT_CHARS);
  const htmlBody = parsed.html ? parsed.html.slice(0, MAX_HTML_CHARS) : null;

  if (!textBody && htmlBody) {
    textBody = htmlBody
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXT_CHARS);
  }

  // Strip oversized attachments (>256KB) implicitly by not persisting binary attachments in D1
  const extracted = extractOtpAndLinks(subject, textBody, htmlBody);
  const snippet = makeSnippet(subject, textBody, htmlBody);
  const emailId = crypto.randomUUID();
  const otpTtl = getOtpTtl(env);
  const otpExpiresAt = extracted.otpCode ? now + otpTtl : null;

  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO emails (
        id, user_id, from_name, from_address, to_address, subject, snippet,
        text_body, html_body, otp_code, verification_url, otp_expires_at,
        trackers_blocked, has_external_images, is_read, is_starred, received_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
    ).bind(
      emailId,
      user.id,
      fromName,
      fromAddress,
      toAddress,
      subject,
      snippet,
      textBody,
      htmlBody,
      extracted.otpCode,
      extracted.verificationUrl,
      otpExpiresAt,
      extracted.trackersBlocked,
      extracted.hasExternalImages ? 1 : 0,
      now,
    ),
    env.DB.prepare(
      'UPDATE users SET total_received = total_received + 1, trackers_blocked = trackers_blocked + ? WHERE id = ?',
    ).bind(extracted.trackersBlocked, user.id),
  ];

  if (extracted.otpCode && otpExpiresAt) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO otps (
          id, email_id, user_id, code, verification_url, sender_name, sender_address, subject, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        emailId,
        user.id,
        extracted.otpCode,
        extracted.verificationUrl,
        fromName,
        fromAddress,
        subject,
        now,
        otpExpiresAt,
      ),
    );
  }

  await env.DB.batch(statements);
}
