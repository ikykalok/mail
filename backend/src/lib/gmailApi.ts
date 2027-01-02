import type { Env, GmailAccountRow } from '../types';
import { base64UrlDecode, base64UrlEncode, decryptSecret, encryptSecret } from './crypto';
import { extractOtpAndLinks } from './otpExtractor';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';
const decoder = new TextDecoder('utf-8');
const encoder = new TextEncoder();

export function getEncryptionSecret(env: Env): string {
  return env.TOKEN_ENCRYPTION_KEY || env.JWT_SECRET;
}

export function detectEmailImportance(subject: string, text: string, otpCode: string | null): boolean {
  if (otpCode) return true;
  return /\b(urgent|important|action\s+required|unpaid|invoice|security\s+alert|verify|password\s+reset|suspended|expiring|overdue)\b/i.test(
    `${subject}\n${text.slice(0, 1200)}`,
  );
}

export async function getValidGmailAccessToken(
  account: GmailAccountRow,
  env: Env,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const encKey = getEncryptionSecret(env);

  if (account.token_expires_at > now + 60 && account.encrypted_access_token) {
    return decryptSecret(account.encrypted_access_token, encKey);
  }

  if (!account.encrypted_refresh_token) {
    throw new Error('Missing Gmail refresh token. Please reconnect your Gmail account.');
  }
  const refreshToken = await decryptSecret(account.encrypted_refresh_token, encKey);
  if (!refreshToken) {
    throw new Error('Empty Gmail refresh token. Please reconnect your Gmail account.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID || '',
      client_secret: env.GOOGLE_CLIENT_SECRET || '',
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gmail token refresh failed (${res.status}): ${errText.slice(0, 160)}`);
  }

  const tokenData = (await res.json()) as { access_token: string; expires_in?: number };
  const newExpiresAt = now + Math.max(300, Number(tokenData.expires_in || 3500));
  const encryptedAccess = await encryptSecret(tokenData.access_token, encKey);

  await env.DB.prepare(
    'UPDATE gmail_accounts SET encrypted_access_token = ?, token_expires_at = ?, updated_at = ? WHERE id = ?',
  )
    .bind(encryptedAccess, newExpiresAt, now, account.id)
    .run();

  account.encrypted_access_token = encryptedAccess;
  account.token_expires_at = newExpiresAt;
  return tokenData.access_token;
}

export async function gmailFetch(
  account: GmailAccountRow,
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const accessToken = await getValidGmailAccessToken(account, env);
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  return fetch(`${GMAIL_API_BASE}${path}`, { ...init, headers });
}

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailMessagePart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    attachmentId?: string;
    size?: number;
    data?: string;
  };
  parts?: GmailMessagePart[];
}

export interface GmailRawMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  sizeEstimate?: number;
  payload?: GmailMessagePart;
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value || '';
}

function parseFromHeader(rawFrom: string): { fromName: string; fromAddress: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(?:"?([^"<]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    const addr = match[2].trim().toLowerCase();
    const name = (match[1] || '').trim() || addr.split('@')[0] || 'Sender';
    return { fromName: name, fromAddress: addr };
  }
  const email = trimmed.replace(/[<>]/g, '').trim().toLowerCase();
  return {
    fromName: email.split('@')[0] || 'Sender',
    fromAddress: email,
  };
}

function decodeGmailBody(b64Url?: string): string {
  if (!b64Url) return '';
  try {
    return decoder.decode(base64UrlDecode(b64Url));
  } catch {
    return '';
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function collectAttachmentsFromPart(
  part: GmailMessagePart | undefined,
  messageId: string,
  out: Array<{ id: string; filename: string; contentType: string; sizeBytes: number }>,
) {
  if (!part) return;
  if (part.filename && part.body?.attachmentId) {
    out.push({
      id: `${messageId}__att__${part.body.attachmentId}__${encodeURIComponent(part.filename)}`,
      filename: part.filename,
      contentType: part.mimeType || 'application/octet-stream',
      sizeBytes: part.body.size || 0,
    });
  }
  for (const child of part.parts || []) {
    collectAttachmentsFromPart(child, messageId, out);
  }
}

function extractBodyFromParts(
  part: GmailMessagePart | undefined,
  acc: { text: string; html: string | null },
) {
  if (!part) return;
  const mime = (part.mimeType || '').toLowerCase();
  if (!part.filename && part.body?.data) {
    const content = decodeGmailBody(part.body.data);
    if (mime === 'text/plain' && !acc.text) {
      acc.text = content;
    } else if (mime === 'text/html' && !acc.html) {
      acc.html = content;
    } else if (!acc.text && !part.parts?.length && mime.startsWith('text/')) {
      acc.text = content;
    }
  }
  for (const child of part.parts || []) {
    extractBodyFromParts(child, acc);
  }
}

function mapGmailFolder(labelIds: string[]): string {
  if (labelIds.includes('TRASH')) return 'trash';
  if (labelIds.includes('SPAM')) return 'spam';
  if (labelIds.includes('DRAFT')) return 'drafts';
  if (labelIds.includes('SENT') && !labelIds.includes('INBOX')) return 'sent';
  if (labelIds.includes('INBOX')) return 'inbox';
  const custom = labelIds.find(
    (l) => !['UNREAD', 'STARRED', 'IMPORTANT', 'CATEGORY_PERSONAL', 'CATEGORY_SOCIAL', 'CATEGORY_PROMOTIONS', 'CATEGORY_UPDATES', 'CATEGORY_FORUMS'].includes(l),
  );
  return custom || 'archive';
}

export function formatGmailMessageSummary(msg: GmailRawMessage, accountEmail: string) {
  const headers = msg.payload?.headers;
  const rawFrom = getHeader(headers, 'From') || accountEmail;
  const { fromName, fromAddress } = parseFromHeader(rawFrom);
  const toAddresses = getHeader(headers, 'To') || accountEmail;
  const ccAddresses = getHeader(headers, 'Cc') || null;
  const subject = getHeader(headers, 'Subject') || '(No Subject)';
  const snippet = decodeHtmlEntities(msg.snippet || '');
  const labels = msg.labelIds || [];
  const receivedAt = Math.floor(Number(msg.internalDate || Date.now()) / 1000);

  const extracted = extractOtpAndLinks(subject, snippet, null);
  const isImportant = labels.includes('IMPORTANT') || detectEmailImportance(subject, snippet, extracted.otpCode);
  const attachments: Array<{ id: string; filename: string; contentType: string; sizeBytes: number }> = [];
  collectAttachmentsFromPart(msg.payload, msg.id, attachments);

  return {
    id: msg.id,
    fromName,
    fromAddress,
    toAddress: toAddresses.split(',')[0]?.trim() || accountEmail,
    toAddresses,
    ccAddresses,
    subject,
    snippet,
    otpCode: extracted.otpCode,
    verificationUrl: extracted.verificationUrl,
    otpExpiresAt: null,
    trackersBlocked: 0,
    hasExternalImages: false,
    isRead: !labels.includes('UNREAD'),
    isStarred: labels.includes('STARRED'),
    folder: mapGmailFolder(labels),
    isImportant,
    aiSummary: null,
    hasAttachments: attachments.length > 0,
    senderVerified: true,
    inReplyTo: getHeader(headers, 'Message-ID') || null,
    threadId: msg.threadId || null,
    attachments,
    receivedAt,
    retentionPolicy: 'permanent' as const,
  };
}

export function formatGmailMessageDetail(msg: GmailRawMessage, accountEmail: string) {
  const summary = formatGmailMessageSummary(msg, accountEmail);
  const acc = { text: '', html: null as string | null };
  extractBodyFromParts(msg.payload, acc);

  let textBody = acc.text;
  if (!textBody && acc.html) {
    textBody = acc.html
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  if (!textBody) {
    textBody = summary.snippet;
  }

  const extracted = extractOtpAndLinks(summary.subject, textBody, acc.html);
  const isImportant =
    summary.isImportant || detectEmailImportance(summary.subject, textBody, extracted.otpCode);

  return {
    ...summary,
    otpCode: extracted.otpCode || summary.otpCode,
    verificationUrl: extracted.verificationUrl || summary.verificationUrl,
    isImportant,
    textBody,
    htmlBody: acc.html,
  };
}

export async function listGmailMessages(
  account: GmailAccountRow,
  env: Env,
  params: { folder?: string; filter?: string; q?: string; limit?: number },
) {
  const limit = Math.min(40, Math.max(1, params.limit || 25));
  const folder = (params.folder || 'inbox').trim();
  const filter = (params.filter || 'all').toLowerCase();
  const userQ = (params.q || '').trim();

  const queryParts: string[] = [];
  let labelId: string | null = null;

  if (folder === 'inbox') labelId = 'INBOX';
  else if (folder === 'sent') labelId = 'SENT';
  else if (folder === 'drafts') labelId = 'DRAFT';
  else if (folder === 'spam') labelId = 'SPAM';
  else if (folder === 'trash') labelId = 'TRASH';
  else if (folder === 'archive') queryParts.push('-in:inbox -in:trash -in:spam');
  else if (folder && folder !== 'all') labelId = folder;

  if (filter === 'unread') queryParts.push('is:unread');
  else if (filter === 'starred') queryParts.push('is:starred');
  else if (filter === 'important') queryParts.push('is:important');
  else if (filter === 'attachments') queryParts.push('has:attachment');
  else if (filter === 'otp' || filter === 'otps') queryParts.push('(OTP OR verification OR passcode OR code)');
  if (userQ) queryParts.push(userQ);

  const qs = new URLSearchParams({ maxResults: String(limit) });
  if (labelId) qs.append('labelIds', labelId);
  if (queryParts.length > 0) qs.set('q', queryParts.join(' '));

  const listRes = await gmailFetch(account, env, `/messages?${qs.toString()}`);
  if (!listRes.ok) {
    const t = await listRes.text().catch(() => '');
    throw new Error(`Gmail list error (${listRes.status}): ${t.slice(0, 180)}`);
  }

  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
    resultSizeEstimate?: number;
  };
  const ids = (listJson.messages || []).map((m) => m.id);

  // Parallel batch metadata fetch for ultra-fast load
  const details: GmailRawMessage[] = [];
  const batchSize = 10;
  for (let i = 0; i < ids.length; i += batchSize) {
    const chunk = ids.slice(i, i + batchSize);
    const fetched = await Promise.all(
      chunk.map(async (id) => {
        const r = await gmailFetch(
          account,
          env,
          `/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=Message-ID`,
        );
        if (!r.ok) return null;
        return (await r.json()) as GmailRawMessage;
      }),
    );
    for (const item of fetched) {
      if (item) details.push(item);
    }
  }

  const emails = details.map((m) => formatGmailMessageSummary(m, account.email));

  // Fetch accurate INBOX unread count in parallel
  const labelRes = await gmailFetch(account, env, '/labels/INBOX');
  let unreadCount = emails.filter((e) => !e.isRead).length;
  let totalCount = emails.length;
  if (labelRes.ok) {
    const lbl = (await labelRes.json()) as { messagesUnread?: number; messagesTotal?: number };
    unreadCount = lbl.messagesUnread ?? unreadCount;
    totalCount = lbl.messagesTotal ?? totalCount;
  }

  // Upsert detected OTPs into permanent gmail_otps cache silently
  const now = Math.floor(Date.now() / 1000);
  const otpWrites: D1PreparedStatement[] = [];
  for (const e of emails) {
    if (e.otpCode) {
      otpWrites.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO gmail_otps (id, gmail_account_id, email_id, code, verification_url, sender_name, sender_address, subject, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          crypto.randomUUID(),
          account.id,
          e.id,
          e.otpCode,
          e.verificationUrl,
          e.fromName,
          e.fromAddress,
          e.subject,
          e.receivedAt,
        ),
      );
    }
  }
  if (otpWrites.length > 0) {
    await env.DB.batch(otpWrites);
  }

  const otpCountRow = await env.DB.prepare(
    'SELECT COUNT(*) AS cnt FROM gmail_otps WHERE gmail_account_id = ?',
  )
    .bind(account.id)
    .first<{ cnt: number }>();

  return {
    emails,
    unreadCount,
    otpCount: otpCountRow?.cnt ?? emails.filter((e) => e.otpCode).length,
    totalCount,
    lastActiveAt: now,
    serverTime: now,
  };
}

function encodeRfc2047Subject(subject: string): string {
  if (/^[\x20-\x7E]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
}

function escapeHtmlBasic(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

export function buildRfc2822Mime(params: {
  fromName: string;
  fromEmail: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  inReplyTo?: string;
  attachments?: Array<{ filename: string; contentType: string; contentBase64: string }>;
}): string {
  const mixedBoundary = `mixed_${crypto.randomUUID().replace(/-/g, '')}`;
  const altBoundary = `alt_${crypto.randomUUID().replace(/-/g, '')}`;
  const htmlContent = params.bodyHtml || `<div style="font-family:sans-serif;line-height:1.6;">${escapeHtmlBasic(params.bodyText)}</div>`;

  const headers: string[] = [
    `From: "${params.fromName.replace(/"/g, '')}" <${params.fromEmail}>`,
    `To: ${params.to.join(', ')}`,
  ];
  if (params.cc && params.cc.length > 0) headers.push(`Cc: ${params.cc.join(', ')}`);
  if (params.bcc && params.bcc.length > 0) headers.push(`Bcc: ${params.bcc.join(', ')}`);
  headers.push(`Subject: ${encodeRfc2047Subject(params.subject)}`);
  headers.push('MIME-Version: 1.0');
  if (params.inReplyTo) {
    headers.push(`In-Reply-To: ${params.inReplyTo}`);
    headers.push(`References: ${params.inReplyTo}`);
  }

  const altPart = [
    `Content-Type: multipart/alternative; boundary="${altBoundary}"`,
    '',
    `--${altBoundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.bodyText,
    '',
    `--${altBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    htmlContent,
    '',
    `--${altBoundary}--`,
  ].join('\r\n');

  const atts = params.attachments || [];
  if (atts.length === 0) {
    return `${headers.join('\r\n')}\r\n${altPart}`;
  }

  headers.push(`Content-Type: multipart/mixed; boundary="${mixedBoundary}"`);
  const parts: string[] = [
    headers.join('\r\n'),
    '',
    `--${mixedBoundary}`,
    altPart,
  ];

  for (const att of atts) {
    const cleanB64 = att.contentBase64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
    const foldedB64 = cleanB64.replace(/(.{76})/g, '$1\r\n');
    const safeName = att.filename.replace(/["\r\n]/g, '_');
    parts.push(
      `--${mixedBoundary}`,
      `Content-Type: ${att.contentType || 'application/octet-stream'}; name="${safeName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${safeName}"`,
      '',
      foldedB64,
    );
  }
  parts.push(`--${mixedBoundary}--`);
  return parts.join('\r\n');
}

export function encodeMimeForGmailRaw(mime: string): string {
  return base64UrlEncode(encoder.encode(mime));
}
