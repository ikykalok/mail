export interface ExtractedOtpResult {
  otpCode: string | null;
  verificationUrl: string | null;
  trackersBlocked: number;
  hasExternalImages: boolean;
}

const OTP_KEYWORDS =
  /\b(otp|code|passcode|pin|verification|verify|confirm|2fa|mfa|security\s+code|login\s+code|auth|one[- ]time|token)\b/i;

const NEGATIVE_CONTEXT =
  /\b(order|invoice|receipt|total|amount|price|usd|inr|rs\.?|year|copyright|zip|postal|phone|tel|street|apt|suite|tracking|ticket)\b/i;

const VERIFY_LINK_KEYWORDS =
  /(verify|confirm|activate|auth|login|magic|token|otp|validate|signin|sign-in)/i;

function stripHtmlTags(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function isLikelyFalsePositiveNumber(code: string, context: string): boolean {
  if (/^(19\d\d|20[0-3]\d)$/.test(code) && !OTP_KEYWORDS.test(context)) {
    return true;
  }
  if (/^0+$/.test(code) && code.length < 6) {
    return true;
  }
  const idx = context.indexOf(code);
  if (idx > 0 && /[$€£₹]\s*$/.test(context.slice(0, idx))) {
    return true;
  }
  return false;
}

export function extractOtpAndLinks(
  subject: string,
  textBody: string,
  htmlBody: string | null,
): ExtractedOtpResult {
  const combinedPlain = [subject, textBody, htmlBody ? stripHtmlTags(htmlBody) : '']
    .filter(Boolean)
    .join('\n');

  let otpCode: string | null = null;

  // Priority 1: Explicit OTP/code phrase followed by a numeric or alphanumeric-with-digits code
  const explicitPatterns = [
    /(?:verification\s+code|security\s+code|login\s+code|one[- ]time\s+(?:password|passcode|code)|passcode|otp(?:\s+code)?|pin(?:\s+code)?|2fa\s+code)\s*(?:is|:|=|-|\s)\s*\*{0,2}([0-9]{3}[-\s][0-9]{3}|(?=[^\s]*\d)[A-Z0-9]{4,8})\*{0,2}/gi,
    /\*{0,2}([0-9]{4,8})\*{0,2}\s+(?:is\s+your\s+(?:verification|security|login|otp|one[- ]time|confirmation)\s+code)/gi,
    /(?:use|enter|type)\s+(?:code\s+)?\*{0,2}([0-9]{4,8})\*{0,2}\s+(?:to\s+(?:verify|log\s*in|sign\s*in|confirm|continue))/gi,
  ];

  for (const pattern of explicitPatterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(combinedPlain)) !== null) {
      if (match[1]) {
        const candidate = match[1].replace(/[-\s]/g, '');
        if (/\d/.test(candidate) && candidate.length >= 4 && candidate.length <= 8) {
          otpCode = candidate;
          break;
        }
      }
    }
    if (otpCode) break;
  }

  // Priority 2: Subject line standalone 4-8 digit code when subject has OTP intent
  if (!otpCode && OTP_KEYWORDS.test(subject)) {
    const subMatch = subject.match(/\b([0-9]{4,8})\b/);
    if (subMatch?.[1] && !isLikelyFalsePositiveNumber(subMatch[1], subject)) {
      otpCode = subMatch[1];
    }
  }

  // Priority 3: Context window search across plain text
  if (!otpCode && OTP_KEYWORDS.test(combinedPlain)) {
    const digitMatches = combinedPlain.matchAll(/\b([0-9]{4,8})\b/g);
    let bestScore = -1;
    for (const m of digitMatches) {
      const candidate = m[1];
      const idx = m.index ?? 0;
      const windowStart = Math.max(0, idx - 60);
      const windowEnd = Math.min(combinedPlain.length, idx + candidate.length + 60);
      const ctx = combinedPlain.slice(windowStart, windowEnd);

      if (isLikelyFalsePositiveNumber(candidate, ctx)) continue;

      let score = 0;
      if (OTP_KEYWORDS.test(ctx)) score += 5;
      if (candidate.length === 6) score += 3;
      else if (candidate.length === 4 || candidate.length === 5 || candidate.length === 8) score += 2;
      if (NEGATIVE_CONTEXT.test(ctx)) score -= 4;

      if (score > bestScore && score >= 4) {
        bestScore = score;
        otpCode = candidate;
      }
    }
  }

  // Verification link extraction (scan both HTML and plain text)
  let verificationUrl: string | null = null;
  const urlSource = [htmlBody, textBody].filter(Boolean).join('\n');
  const urlRegex = /https?:\/\/[^\s"'<>()]+/gi;
  const urls = urlSource.match(urlRegex) || [];
  for (const rawUrl of urls) {
    const cleaned = rawUrl.replace(/[.,;!?]+$/, '');
    if (
      VERIFY_LINK_KEYWORDS.test(cleaned) &&
      !/\.(png|jpg|jpeg|gif|svg|css|js|ico|woff2?)(\?|$)/i.test(cleaned) &&
      !/(unsubscribe|preferences|privacy|terms|facebook\.com|twitter\.com|instagram\.com)/i.test(cleaned)
    ) {
      verificationUrl = cleaned.slice(0, 1024);
      break;
    }
  }

  // Tracker & external image detection
  let trackersBlocked = 0;
  let hasExternalImages = false;
  if (htmlBody) {
    const imgTags = htmlBody.match(/<img\b[^>]*>/gi) || [];
    for (const tag of imgTags) {
      const srcMatch = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
      const src = srcMatch?.[1] || '';
      if (/^https?:\/\//i.test(src)) {
        hasExternalImages = true;
      }
      const isPixelDim =
        /\b(?:width|height)\s*=\s*["']?(?:0|1)(?:px)?["']?/i.test(tag) ||
        /style\s*=\s*["'][^"']*(?:width\s*:\s*(?:0|1)px|height\s*:\s*(?:0|1)px|display\s*:\s*none)/i.test(tag);
      const isTrackerUrl =
        /(\/open|\/track|\/pixel|\/beacon|mailtrack|sendgrid\.net\/wf\/open|mailchimp|hubspot|mandrillapp|list-manage\.com\/track|doubleclick|google-analytics)/i.test(
          src,
        );
      if (isPixelDim || isTrackerUrl) {
        trackersBlocked++;
      }
    }
  }

  return {
    otpCode,
    verificationUrl,
    trackersBlocked,
    hasExternalImages,
  };
}
