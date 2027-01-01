import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { ArrowLeft, Copy, ExternalLink, Image, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { EmailDetail } from '../lib/api';
import { formatRelativeTime, PastelAvatar } from './PaperPrimitives';

interface EmailViewerProps {
  email: EmailDetail;
  onBack: () => void;
  onCopyOtp: (code: string) => void;
  onToggleStar: () => void;
  onDelete: () => void;
}

export function EmailViewer({
  email,
  onBack,
  onCopyOtp,
  onToggleStar,
  onDelete,
}: EmailViewerProps) {
  const [allowImages, setAllowImages] = useState(false);

  const sanitizedHtml = useMemo(() => {
    if (!email.htmlBody) return null;
    let html = email.htmlBody;
    if (!allowImages) {
      html = html.replace(/<img\b[^>]*>/gi, (tag) => {
        if (/width=["']?(?:0|1)|height=["']?(?:0|1)|open|track|pixel/i.test(tag)) {
          return '';
        }
        return '<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:#F7F4F0;color:#6E6E77;font-size:11px;font-weight:600;">[External image blocked]</span>';
      });
    }
    return DOMPurify.sanitize(html, {
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick'],
    });
  }, [email.htmlBody, allowImages]);

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-xs font-semibold paper-btn-secondary inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Inbox
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStar}
            className={`p-2 rounded-full transition-colors ${
              email.isStarred ? 'bg-[#FFF4B8] text-[#5C4B00]' : 'paper-btn-secondary text-[#6E6E77]'
            }`}
            aria-label="Star email"
          >
            <Star className={`w-4 h-4 ${email.isStarred ? 'fill-[#F5B700]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-2 rounded-full bg-[#FFE4E6] text-[#881337] hover:bg-[#FECDD3] transition-colors"
            aria-label="Delete email"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Soft Lavender OTP Banner */}
      {email.otpCode && (
        <div className="rounded-[22px] bg-[#ECE6FF] p-5 flex items-center justify-between gap-3 flex-wrap shadow-[0_6px_20px_rgba(24,24,27,0.04)]">
          <div>
            <span className="inline-block px-2.5 py-0.5 bg-[#FFFFFF]/80 text-[#3F2D85] rounded-full text-[11px] font-semibold">
              Auto-Detected OTP • 5-Day TTL
            </span>
            <p className="font-mono font-bold text-2xl tracking-widest text-[#18181B] mt-1.5">
              {email.otpCode}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {email.verificationUrl && (
              <a
                href={email.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#FFFFFF] text-[#18181B] rounded-full text-xs font-semibold inline-flex items-center gap-1"
              >
                Verify <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onCopyOtp(email.otpCode!)}
              className="px-4 py-2 text-xs font-semibold paper-btn-primary inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copy OTP
            </button>
          </div>
        </div>
      )}

      {/* Email Reading Paper Canvas */}
      <div className="paper-card p-5 sm:p-6">
        <h1 className="font-display font-bold text-xl leading-snug text-[#18181B]">
          {email.subject}
        </h1>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <PastelAvatar name={email.fromName} seed={email.fromAddress} size={40} />
            <div className="min-w-0">
              <p className="font-semibold text-sm text-[#18181B] truncate">{email.fromName}</p>
              <p className="text-xs text-[#6E6E77] truncate">{email.fromAddress}</p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#9A9AA3] shrink-0">
            {formatRelativeTime(email.receivedAt)}
          </span>
        </div>

        <div className="mt-4 pt-3.5 border-t border-[#F1EFEA] flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#E8F8EF] text-[#14532D] rounded-full text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {email.trackersBlocked > 0
              ? `${email.trackersBlocked} Trackers Blocked`
              : 'Trackers Blocked'}
          </span>

          {email.hasExternalImages && (
            <button
              type="button"
              onClick={() => setAllowImages((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#F7F4F0] hover:bg-[#ECE8E2] text-[#18181B] rounded-full text-xs font-semibold"
            >
              <Image className="w-3.5 h-3.5" />
              {allowImages ? 'Hide Images' : 'Load Images'}
            </button>
          )}
        </div>

        <div className="mt-5 text-sm leading-relaxed text-[#18181B] overflow-x-auto">
          {sanitizedHtml ? (
            <div
              className="prose prose-sm max-w-none break-words"
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-sm text-[#18181B]">{email.textBody}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
