import type { Env, UserRow } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';
import { extractOtpAndLinks } from '../lib/otpExtractor';
import { detectImportance } from '../emailHandler';
import { buildRfc2822Mime, encodeMimeForGmailRaw, gmailFetch } from '../lib/gmailApi';

const MAX_ATTACHMENT_BYTES = 1_572_864; // 1.5 MB
const MAX_TOTAL_ATTACHMENTS_BYTES = 3_145_728; // 3 MB

interface IncomingAttachment {
  filename: string;
  contentType?: string;
  contentBase64: string;
}

function estimateBase64Bytes(b64: string): number {
  const clean = b64.replace(/\s+/g, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function normalizeEmailList(input: string[] | string | undefined): string[] {
  if (!input) return [];
  const arr = Array.isArray(input) ? input : input.split(/[,;]/);
  return arr
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

export async function sendViaResend(
  env: Env,
  params: {
    fromName: string;
    fromEmail: string;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    text: string;
    html?: string | null;
    inReplyTo?: string | null;
    attachments: Array<{ filename: string; contentBase64: string }>;
  },
): Promise<{ ok: boolean; id?: string; error?: string }> {
  // Strict Guardrail: Resend is ONLY allowed for custom @itsalok.in addresses
  if (!params.fromEmail.toLowerCase().endsWith(`@${env.EMAIL_DOMAIN.toLowerCase()}`)) {
    throw new Error('Resend API is restricted strictly to custom @itsalok.in addresses.');
  }
  if (!env.RESEND_API_KEY) {
    return { ok: false, error: 'RESEND_API_KEY is not configured.' };
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `${params.fromName} <${params.fromEmail}>`,
      to: params.to,
      ...(params.cc.length > 0 ? { cc: params.cc } : {}),
      ...(params.bcc.length > 0 ? { bcc: params.bcc } : {}),
      reply_to: params.fromEmail,
      subject: params.subject,
      text: params.text,
      html: params.html || undefined,
      ...(params.inReplyTo ? { headers: { 'In-Reply-To': params.inReplyTo } } : {}),
      ...(params.attachments.length > 0
        ? {
            attachments: params.attachments.map((a) => ({
              filename: a.filename,
              content: a.contentBase64,
            })),
          }
        : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { ok: false, error: `Resend HTTP ${res.status}: ${errText.slice(0, 180)}` };
  }

  const data = (await res.json()) as { id?: string };
  return { ok: true, id: data.id };
}

export async function handleComposeRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // POST /api/v1/emails/send (@itsalok.in ONLY; Gmail uses /api/v1/gmail/send)
  if (method === 'POST' && path === '/api/v1/emails/send') {
    const auth = await authenticateRequest(request, env, { forceTouch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    if (auth.provider === 'gmail') {
      return errorResponse(
        'Connected Gmail accounts must send via Google Gmail API (/api/v1/gmail/send), never Resend.',
        400,
        request,
        env,
      );
    }

    let body: {
      to?: string[] | string;
      cc?: string[] | string;
      bcc?: string[] | string;
      subject?: string;
      bodyText?: string;
      bodyHtml?: string;
      inReplyTo?: string;
      threadId?: string;
      draftId?: string;
      attachments?: IncomingAttachment[];
    };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    const toList = normalizeEmailList(body.to);
    const ccList = normalizeEmailList(body.cc);
    const bccList = normalizeEmailList(body.bcc);

    if (toList.length === 0) {
      return errorResponse('At least one valid recipient in To is required.', 400, request, env);
    }

    const subject = (body.subject || '(No Subject)').trim().slice(0, 300);
    const textBody = (body.bodyText || '').slice(0, 120_000);
    const htmlBody = body.bodyHtml ? body.bodyHtml.slice(0, 220_000) : null;
    const snippet = (textBody || subject).replace(/\s+/g, ' ').trim().slice(0, 160);

    const validAttachments: Array<{
      filename: string;
      contentType: string;
      sizeBytes: number;
      contentBase64: string;
    }> = [];
    let totalAttBytes = 0;

    for (const att of body.attachments || []) {
      if (!att?.filename || !att?.contentBase64) continue;
      const cleanB64 = att.contentBase64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
      const sizeBytes = estimateBase64Bytes(cleanB64);
      if (sizeBytes === 0 || sizeBytes > MAX_ATTACHMENT_BYTES) {
        return errorResponse(`Attachment "${att.filename}" exceeds the 1.5 MB limit.`, 400, request, env);
      }
      totalAttBytes += sizeBytes;
      if (totalAttBytes > MAX_TOTAL_ATTACHMENTS_BYTES) {
        return errorResponse('Total attachments exceed 3 MB limit per email.', 400, request, env);
      }
      validAttachments.push({
        filename: att.filename.slice(0, 180),
        contentType: (att.contentType || 'application/octet-stream').slice(0, 120),
        sizeBytes,
        contentBase64: cleanB64,
      });
    }

    const now = Math.floor(Date.now() / 1000);
    const sentEmailId = crypto.randomUUID();
    const threadId = body.threadId || sentEmailId;

    const statements: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO emails (
          id, user_id, from_name, from_address, to_address, to_addresses, cc_addresses, bcc_addresses,
          subject, snippet, text_body, html_body, trackers_blocked, has_external_images,
          is_read, is_starred, folder, is_important, has_attachments, in_reply_to, thread_id, sender_verified, received_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, 0, 'sent', 0, ?, ?, ?, 1, ?)`,
      ).bind(
        sentEmailId,
        auth.user.id,
        auth.user.full_name,
        auth.user.email,
        toList[0],
        toList.join(', '),
        ccList.length > 0 ? ccList.join(', ') : null,
        bccList.length > 0 ? bccList.join(', ') : null,
        subject,
        snippet,
        textBody,
        htmlBody,
        validAttachments.length > 0 ? 1 : 0,
        body.inReplyTo || null,
        threadId,
        now,
      ),
    ];

    for (const att of validAttachments) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO attachments (id, email_id, user_id, filename, content_type, size_bytes, content_base64, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(crypto.randomUUID(), sentEmailId, auth.user.id, att.filename, att.contentType, att.sizeBytes, att.contentBase64, now),
      );
    }

    if (body.draftId) {
      statements.push(
        env.DB.prepare('DELETE FROM attachments WHERE email_id = ? AND user_id = ?').bind(body.draftId, auth.user.id),
        env.DB.prepare("DELETE FROM emails WHERE id = ? AND user_id = ? AND folder = 'drafts'").bind(body.draftId, auth.user.id),
      );
    }

    await env.DB.batch(statements);

    // 1. Instant free internal delivery for @itsalok.in recipients
    const allRecipients = Array.from(new Set([...toList, ...ccList, ...bccList]));
    const domainSuffix = `@${env.EMAIL_DOMAIN.toLowerCase()}`;
    const internalRecipients = allRecipients.filter((r) => r.endsWith(domainSuffix));
    const externalRecipients = allRecipients.filter((r) => !r.endsWith(domainSuffix));

    let internalDelivered = 0;
    const missingInternal: string[] = [];

    if (internalRecipients.length > 0) {
      const extracted = extractOtpAndLinks(subject, textBody, htmlBody);
      const isImportant = detectImportance(subject, textBody, extracted.otpCode) ? 1 : 0;

      for (const rcptEmail of internalRecipients) {
        const rcpt = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
          .bind(rcptEmail)
          .first<UserRow>();

        if (!rcpt) {
          missingInternal.push(rcptEmail);
          continue;
        }

        const inboxId = crypto.randomUUID();
        const rcptStatements: D1PreparedStatement[] = [
          env.DB.prepare(
            `INSERT INTO emails (
              id, user_id, from_name, from_address, to_address, to_addresses, cc_addresses,
              subject, snippet, text_body, html_body, otp_code, verification_url, otp_expires_at,
              trackers_blocked, has_external_images, is_read, is_starred, folder,
              is_important, has_attachments, in_reply_to, thread_id, sender_verified, received_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, 0, 0, 'inbox', ?, ?, ?, ?, 1, ?)`,
          ).bind(
            inboxId,
            rcpt.id,
            auth.user.full_name,
            auth.user.email,
            rcptEmail,
            toList.join(', '),
            ccList.length > 0 ? ccList.join(', ') : null,
            subject,
            snippet,
            textBody,
            htmlBody,
            extracted.otpCode,
            extracted.verificationUrl,
            isImportant,
            validAttachments.length > 0 ? 1 : 0,
            body.inReplyTo || null,
            threadId,
            now,
          ),
          env.DB.prepare('UPDATE users SET total_received = total_received + 1 WHERE id = ?').bind(rcpt.id),
        ];

        for (const att of validAttachments) {
          rcptStatements.push(
            env.DB.prepare(
              `INSERT INTO attachments (id, email_id, user_id, filename, content_type, size_bytes, content_base64, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            ).bind(crypto.randomUUID(), inboxId, rcpt.id, att.filename, att.contentType, att.sizeBytes, att.contentBase64, now),
          );
        }

        if (extracted.otpCode) {
          rcptStatements.push(
            env.DB.prepare(
              `INSERT INTO otps (
                id, email_id, user_id, code, verification_url, sender_name, sender_address, subject, created_at, expires_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            ).bind(
              crypto.randomUUID(),
              inboxId,
              rcpt.id,
              extracted.otpCode,
              extracted.verificationUrl,
              auth.user.full_name,
              auth.user.email,
              subject,
              now,
            ),
          );
        }

        await env.DB.batch(rcptStatements);
        internalDelivered++;
      }
    }

    // 2. External recipients delivered strictly via Resend API
    let externalStatus: 'none' | 'delivered' | 'relay_error' = 'none';
    let resendId: string | undefined;
    let deliveryNotice: string | undefined;

    if (externalRecipients.length > 0) {
      const extTo = toList.filter((r) => !r.endsWith(domainSuffix));
      const extCc = ccList.filter((r) => !r.endsWith(domainSuffix));
      const extBcc = bccList.filter((r) => !r.endsWith(domainSuffix));
      const resendRes = await sendViaResend(env, {
        fromName: auth.user.full_name,
        fromEmail: auth.user.email,
        to: extTo.length > 0 ? extTo : externalRecipients,
        cc: extTo.length > 0 ? extCc : [],
        bcc: extTo.length > 0 ? extBcc : [],
        subject,
        text: textBody,
        html: htmlBody,
        inReplyTo: body.inReplyTo,
        attachments: validAttachments.map((a) => ({
          filename: a.filename,
          contentBase64: a.contentBase64,
        })),
      });

      if (resendRes.ok) {
        externalStatus = 'delivered';
        resendId = resendRes.id;
      } else {
        externalStatus = 'relay_error';
        deliveryNotice = resendRes.error;
      }
    }

    return jsonResponse(
      {
        ok: externalStatus !== 'relay_error',
        id: sentEmailId,
        deliveryStatus: externalStatus === 'relay_error' ? 'external_error' : 'delivered',
        sentVia: externalRecipients.length > 0 ? 'resend' : 'internal',
        ...(resendId ? { resendId } : {}),
        internalDelivered,
        missingInternal,
        externalStatus,
        ...(deliveryNotice ? { notice: deliveryNotice } : {}),
      },
      externalStatus === 'relay_error' ? 502 : 201,
      request,
      env,
    );
  }

  // POST /api/v1/drafts
  if (method === 'POST' && path === '/api/v1/drafts') {
    const auth = await authenticateRequest(request, env, { forceTouch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    let body: { to?: string[] | string; cc?: string[] | string; subject?: string; bodyText?: string; bodyHtml?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    if (auth.provider === 'gmail') {
      const mime = buildRfc2822Mime({
        fromName: auth.gmailAccount.display_name,
        fromEmail: auth.gmailAccount.email,
        to: normalizeEmailList(body.to),
        cc: normalizeEmailList(body.cc),
        subject: body.subject || '(Draft)',
        bodyText: body.bodyText || '',
      });
      const r = await gmailFetch(auth.gmailAccount, env, '/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { raw: encodeMimeForGmailRaw(mime) } }),
      });
      if (!r.ok) return errorResponse('Failed to save Gmail draft.', r.status, request, env);
      const created = (await r.json()) as { id: string };
      return jsonResponse({ ok: true, id: created.id }, 201, request, env);
    }

    const toList = normalizeEmailList(body.to);
    const ccList = normalizeEmailList(body.cc);
    const subject = (body.subject || '').slice(0, 300);
    const textBody = (body.bodyText || '').slice(0, 120_000);
    const htmlBody = body.bodyHtml ? body.bodyHtml.slice(0, 220_000) : null;
    const snippet = (textBody || subject || 'Draft').replace(/\s+/g, ' ').trim().slice(0, 160);
    const now = Math.floor(Date.now() / 1000);
    const id = crypto.randomUUID();

    await env.DB.prepare(
      `INSERT INTO emails (
        id, user_id, from_name, from_address, to_address, to_addresses, cc_addresses,
        subject, snippet, text_body, html_body, is_read, is_starred, folder, sender_verified, received_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, 'drafts', 1, ?)`,
    )
      .bind(
        id,
        auth.user.id,
        auth.user.full_name,
        auth.user.email,
        toList[0] || '',
        toList.join(', '),
        ccList.length > 0 ? ccList.join(', ') : null,
        subject || '(Draft)',
        snippet,
        textBody,
        htmlBody,
        now,
      )
      .run();

    return jsonResponse({ ok: true, id }, 201, request, env);
  }

  // PUT / DELETE /api/v1/drafts/:id
  const draftMatch = path.match(/^\/api\/v1\/drafts\/([^/]+)$/);
  if (draftMatch) {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);
    const draftId = decodeURIComponent(draftMatch[1]);

    if (auth.provider === 'gmail') {
      if (method === 'DELETE') {
        await gmailFetch(auth.gmailAccount, env, `/drafts/${encodeURIComponent(draftId)}`, {
          method: 'DELETE',
        });
        return jsonResponse({ ok: true, id: draftId }, 200, request, env);
      }
      return jsonResponse({ ok: true, id: draftId }, 200, request, env);
    }

    if (method === 'PUT') {
      let body: { to?: string[] | string; cc?: string[] | string; subject?: string; bodyText?: string; bodyHtml?: string };
      try {
        body = await request.json();
      } catch {
        return errorResponse('Invalid JSON payload.', 400, request, env);
      }

      const toList = normalizeEmailList(body.to);
      const ccList = normalizeEmailList(body.cc);
      const subject = (body.subject || '(Draft)').slice(0, 300);
      const textBody = (body.bodyText || '').slice(0, 120_000);
      const htmlBody = body.bodyHtml ? body.bodyHtml.slice(0, 220_000) : null;
      const snippet = (textBody || subject).replace(/\s+/g, ' ').trim().slice(0, 160);
      const now = Math.floor(Date.now() / 1000);

      await env.DB.prepare(
        `UPDATE emails SET to_address = ?, to_addresses = ?, cc_addresses = ?, subject = ?, snippet = ?, text_body = ?, html_body = ?, received_at = ?
         WHERE id = ? AND user_id = ? AND folder = 'drafts'`,
      )
        .bind(toList[0] || '', toList.join(', '), ccList.join(', ') || null, subject, snippet, textBody, htmlBody, now, draftId, auth.user.id)
        .run();

      return jsonResponse({ ok: true, id: draftId }, 200, request, env);
    }

    if (method === 'DELETE') {
      await env.DB.prepare("DELETE FROM emails WHERE id = ? AND user_id = ? AND folder = 'drafts'")
        .bind(draftId, auth.user.id)
        .run();
      return jsonResponse({ ok: true, id: draftId }, 200, request, env);
    }
  }

  return null;
}
