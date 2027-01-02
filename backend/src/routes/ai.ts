import type { EmailRow, Env } from '../types';
import { authenticateRequest } from '../lib/authMiddleware';
import { errorResponse, jsonResponse } from '../lib/validation';
import { detectImportance } from '../emailHandler';
import { formatGmailMessageDetail, gmailFetch } from '../lib/gmailApi';
import type { GmailRawMessage } from '../lib/gmailApi';

function summarizeText(subject: string, textBody: string): string[] {
  const clean = textBody.replace(/\s+/g, ' ').trim();
  if (!clean) return [subject || 'Empty message'];
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 18 && s.length < 240);

  if (sentences.length === 0) {
    return [clean.slice(0, 180)];
  }
  return sentences.slice(0, 3);
}

function buildQuickReplies(subject: string, textBody: string, otpCode: string | null): string[] {
  const lower = `${subject} ${textBody}`.toLowerCase();
  if (otpCode) {
    return [
      'Thanks, I received the verification code.',
      'Verified successfully — appreciate the quick update.',
    ];
  }
  if (/invoice|payment|bill|due/i.test(lower)) {
    return [
      'Thank you, I have received the invoice and will process it shortly.',
      'Could you please confirm the payment reference details?',
      'Payment has been completed — please confirm receipt.',
    ];
  }
  if (/meeting|schedule|calendar|tomorrow|today|call/i.test(lower)) {
    return [
      'Sounds good, I will join at the scheduled time.',
      'Could we move this meeting by 30 minutes?',
      'Thanks for the invite — added to my calendar!',
    ];
  }
  return [
    'Thanks for sending this over — received!',
    'Got it, I will review this and get back to you soon.',
    'Thank you for the update!',
  ];
}

export async function handleAiRoutes(
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> {
  if (request.method.toUpperCase() === 'POST' && path === '/api/v1/ai/analyze') {
    const auth = await authenticateRequest(request, env, { touch: true });
    if (!auth) return errorResponse('Unauthorized', 401, request, env);

    let body: { emailId?: string; subject?: string; textBody?: string };
    try {
      body = await request.json();
    } catch {
      return errorResponse('Invalid JSON payload.', 400, request, env);
    }

    let subject = body.subject || '';
    let textBody = body.textBody || '';
    let otpCode: string | null = null;

    if (body.emailId) {
      if (auth.provider === 'gmail') {
        const r = await gmailFetch(
          auth.gmailAccount,
          env,
          `/messages/${encodeURIComponent(body.emailId)}?format=full`,
        );
        if (!r.ok) return errorResponse('Email not found.', 404, request, env);
        const detail = formatGmailMessageDetail((await r.json()) as GmailRawMessage, auth.gmailAccount.email);
        subject = detail.subject;
        textBody = detail.textBody;
        otpCode = detail.otpCode;
      } else {
        const row = await env.DB.prepare('SELECT * FROM emails WHERE id = ? AND user_id = ?')
          .bind(body.emailId, auth.user.id)
          .first<EmailRow>();
        if (!row) return errorResponse('Email not found.', 404, request, env);
        subject = row.subject;
        textBody = row.text_body;
        otpCode = row.otp_code;
      }
    }

    const isImportant = detectImportance(subject, textBody, otpCode);
    const importanceReason = otpCode
      ? `OTP Detected: ${otpCode} — Tap to Copy`
      : isImportant
        ? 'This message is highly important.'
        : 'Standard priority message.';

    const bullets = summarizeText(subject, textBody);
    const quickReplies = buildQuickReplies(subject, textBody, otpCode);

    const suggestedTask = /\b(invoice|pay|settle|review|reply|confirm|submit|deadline|due)\b/i.test(
      `${subject} ${textBody}`,
    )
      ? { title: subject.slice(0, 80), priority: isImportant ? 'high' : 'normal' }
      : null;

    const suggestedEvent = /\b(meeting|call|gala|webinar|appointment|pm|am)\b/i.test(
      `${subject} ${textBody}`,
    )
      ? { title: subject.slice(0, 80) }
      : null;

    if (body.emailId && auth.provider === 'itsalok') {
      await env.DB.prepare('UPDATE emails SET ai_summary = ?, is_important = ? WHERE id = ? AND user_id = ?')
        .bind(bullets.join(' • '), isImportant ? 1 : 0, body.emailId, auth.user.id)
        .run();
    }

    return jsonResponse(
      {
        isImportant,
        importanceReason,
        summaryBullets: bullets,
        quickReplies,
        suggestedTask,
        suggestedEvent,
      },
      200,
      request,
      env,
    );
  }

  return null;
}
