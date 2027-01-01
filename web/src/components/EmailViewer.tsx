import React, { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { ArrowLeft, Copy, ExternalLink, Image, ShieldCheck, Star, Trash2 } from 'lucide-react';
import { EmailDetail } from '../lib/api';
import { formatRelativeTime, NeoAvatar } from './neo/NeoPrimitives';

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
        return '<span style="display:inline-block;padding:2px 8px;border:1.5px solid #111;border-radius:8px;background:#FFF3B0;font-size:11px;font-weight:700;">[External image blocked]</span>';
      });
    }
    return DOMPurify.sanitize(html, {
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick'],
    });
  }, [email.htmlBody, allowImages]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 bg-[#FFFFFF] text-xs font-bold neo-btn-sm inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Inbox
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStar}
            className={`p-2 neo-btn-sm ${email.isStarred ? 'bg-[#FFE14D]' : 'bg-[#FFFFFF]'}`}
            aria-label="Star email"
          >
            <Star className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-2 bg-[#FFE0E6] neo-btn-sm"
            aria-label="Delete email"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Auto-Detected OTP Banner */}
      {email.otpCode && (
        <div className="neo-card p-4 bg-[#E8E0FF] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="inline-block px-2 py-0.5 bg-[#FFFFFF] border border-[#111111] rounded-full text-[10px] font-bold uppercase">
              Auto-Detected OTP • 5-Day TTL
            </span>
            <p className="font-mono font-bold text-2xl tracking-widest mt-1">{email.otpCode}</p>
          </div>
          <div className="flex items-center gap-2">
            {email.verificationUrl && (
              <a
                href={email.verificationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-[#FFFFFF] text-xs font-bold neo-btn-sm inline-flex items-center gap-1"
              >
                Verify <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onCopyOtp(email.otpCode!)}
              className="px-4 py-2 bg-[#FFE14D] text-xs font-bold neo-btn-sm inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" /> Copy OTP
            </button>
          </div>
        </div>
      )}

      {/* Email Header & Privacy Shield */}
      <div className="neo-card p-5 bg-[#FFFFFF]">
        <h1 className="font-display font-bold text-xl leading-snug">{email.subject}</h1>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <NeoAvatar seed={email.fromAddress} size={40} />
            <div className="min-w-0">
              <p className="font-display font-bold text-sm truncate">{email.fromName}</p>
              <p className="text-xs font-medium text-[#71717A] truncate">{email.fromAddress}</p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#71717A] shrink-0">
            {formatRelativeTime(email.receivedAt)}
          </span>
        </div>

        <div className="mt-4 pt-3 border-t-2 border-[#111111] flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#9CE0EE] border-2 border-[#111111] rounded-full text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            {email.trackersBlocked > 0
              ? `${email.trackersBlocked} Trackers Blocked`
              : 'Trackers Blocked'}
          </span>

          {email.hasExternalImages && (
            <button
              type="button"
              onClick={() => setAllowImages((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF3B0] border-2 border-[#111111] rounded-full text-xs font-bold"
            >
              <Image className="w-3.5 h-3.5" />
              {allowImages ? 'Hide External Images' : 'Load External Images'}
            </button>
          )}
        </div>

        {/* Sandboxed Email Content */}
        <div className="mt-4 text-sm leading-relaxed text-[#18181B] overflow-x-auto">
          {sanitizedHtml ? (
            <div
              className="prose prose-sm max-w-none break-words"
              dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
            />
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-sm">{email.textBody}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
