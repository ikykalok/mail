import PostalMime from 'postal-mime';
import type { Env, UserRow } from './types';
import { extractOtpAndLinks } from './lib/otpExtractor';
import { getOtpTtl, isUserExpired, purgeUserAccount } from './lib/activity';

const MAX_TEXT_CHARS = 120_000;
const MAX_HTML_CHARS = 220_000;
const MAX_ATTACHMENT_BYTES = 1_572_864; // 1.5 MB per attachment
const MAX_EMAIL_ATTACHMENTS_BYTES = 3_145_728; // 3 MB total per email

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

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function detectImportance(subject: string, text: string, otpCode: string | null): boolean {
  if (otpCode) return true;
  return /\b(urgent|important|action\s+required|unpaid|invoice|security\s+alert|verify|password\s+reset|suspended|expiring|overdue)\b/i.test(
    `${subject}\n${text.slice(0, 1200)}`,
  );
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

  const rawBuffer = await new Response(message.raw).arrayBuffer();
  const parsed = await PostalMime.parse(rawBuffer);

  const fromAddress = parsed.from?.address?.toLowerCase() || extractEmailAddress(message.from);
  const fromName = (parsed.from?.name || fromAddress.split('@')[0] || 'Sender').slice(0, 120);
  const subject = (parsed.subject || '(No Subject)').slice(0, 300);

  const authResults = message.headers.get('authentication-results') || '';
  const senderVerified =
    fromAddress.endsWith(`@${env.EMAIL_DOMAIN}`) ||
    /spf=pass|dkim=pass/i.test(authResults)
      ? 1
      : 0;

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

  const extracted = extractOtpAndLinks(subject, textBody, htmlBody);
  const snippet = makeSnippet(subject, textBody, htmlBody);
  const emailId = crypto.randomUUID();
  const otpTtl = getOtpTtl(env);
  const otpExpiresAt = extracted.otpCode ? now + otpTtl : null;
  const isImportant = detectImportance(subject, textBody, extracted.otpCode) ? 1 : 0;

  // Store safe attachments <= 1.5 MB each, <= 3 MB total
  const storedAttachments: Array<{
    id: string;
    filename: string;
    contentType: string;
    sizeBytes: number;
    contentBase64: string;
  }> = [];
  let runningBytes = 0;

  for (const att of parsed.attachments || []) {
    const rawContent = att.content;
    const bytes =
      rawContent instanceof Uint8Array
        ? rawContent
        : typeof rawContent === 'string'
          ? new TextEncoder().encode(rawContent)
          : new Uint8Array(rawContent);

    if (bytes.byteLength === 0 || bytes.byteLength > MAX_ATTACHMENT_BYTES) continue;
    if (runningBytes + bytes.byteLength > MAX_EMAIL_ATTACHMENTS_BYTES) continue;

    runningBytes += bytes.byteLength;
    storedAttachments.push({
      id: crypto.randomUUID(),
      filename: (att.filename || 'attachment.bin').slice(0, 180),
      contentType: (att.mimeType || 'application/octet-stream').slice(0, 120),
      sizeBytes: bytes.byteLength,
      contentBase64: uint8ToBase64(bytes),
    });
  }

  const toList = parsed.to?.map((t) => t.address).filter(Boolean).join(', ') || toAddress;
  const ccList = parsed.cc?.map((c) => c.address).filter(Boolean).join(', ') || null;

  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO emails (
        id, user_id, from_name, from_address, to_address, to_addresses, cc_addresses,
        subject, snippet, text_body, html_body, otp_code, verification_url, otp_expires_at,
        trackers_blocked, has_external_images, is_read, is_starred, folder,
        is_important, has_attachments, in_reply_to, thread_id, sender_verified, received_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'inbox', ?, ?, ?, ?, ?, ?)`,
    ).bind(
      emailId,
      user.id,
      fromName,
      fromAddress,
      toAddress,
      toList,
      ccList,
      subject,
      snippet,
      textBody,
      htmlBody,
      extracted.otpCode,
      extracted.verificationUrl,
      otpExpiresAt,
      extracted.trackersBlocked,
      extracted.hasExternalImages ? 1 : 0,
      isImportant,
      storedAttachments.length > 0 ? 1 : 0,
      parsed.inReplyTo || null,
      parsed.messageId || emailId,
      senderVerified,
      now,
    ),
    env.DB.prepare(
      'UPDATE users SET total_received = total_received + 1, trackers_blocked = trackers_blocked + ? WHERE id = ?',
    ).bind(extracted.trackersBlocked, user.id),
  ];

  for (const att of storedAttachments) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO attachments (id, email_id, user_id, filename, content_type, size_bytes, content_base64, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(att.id, emailId, user.id, att.filename, att.contentType, att.sizeBytes, att.contentBase64, now),
    );
  }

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
