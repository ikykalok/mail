import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, KeyRound, Sparkles, Trash2 } from 'lucide-react';
import { EmailSummary, OtpEntry } from '../lib/api';
import { formatRelativeTime, UserAvatar } from './WorkspaceUtils';

interface AiFeaturesViewProps {
  otps: OtpEntry[];
  emails: EmailSummary[];
  onCopyOtp: (code: string) => void;
  onOpenEmail: (emailId: string) => void;
  onDeleteOtp: (id: string) => void;
}

export function AiFeaturesView({
  otps,
  emails,
  onCopyOtp,
  onOpenEmail,
  onDeleteOtp,
}: AiFeaturesViewProps) {
  const [nowEpoch, setNowEpoch] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const t = setInterval(() => setNowEpoch(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);

  const priorityEmails = emails.filter((e) => e.isImportant || e.otpCode);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#FFFFFF]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-xl text-[#111827]">AI Features & Smart OTP Vault</h1>
          <p className="text-xs text-[#6B7280] mt-0.5">
            Automatic 5-day OTP extraction, priority detection, and 1-click summaries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F0FF] text-[#7C3AED] text-xs font-semibold">
          <Sparkles className="w-4 h-4" /> Smart Engine Active
        </span>
      </div>

      {/* 5-Day OTP Vault */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <KeyRound className="w-4 h-4 text-[#7C3AED]" />
          <h2 className="text-sm font-bold text-[#111827]">Active Verification Codes (5-Day Auto-Expiry)</h2>
        </div>

        {otps.length === 0 ? (
          <div className="p-6 rounded-2xl border border-[#EAECEF] bg-[#FAFAFB] text-center">
            <p className="text-sm font-semibold text-[#111827]">No active OTPs right now</p>
            <p className="text-xs text-[#6B7280] mt-1">
              Verification codes sent to your @itsalok.in mailbox appear here within seconds.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {otps.map((otp) => {
              const diff = Math.max(0, otp.expiresAt - nowEpoch);
              const days = Math.floor(diff / 86400);
              const hours = Math.floor((diff % 86400) / 3600);
              return (
                <div
                  key={otp.id}
                  className="p-4 rounded-2xl border border-[#EDE4FF] bg-[#FAF8FF] flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111827] truncate">{otp.senderName}</p>
                      <p className="text-[11px] text-[#6B7280] truncate">{otp.subject}</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-white border border-[#EDE4FF] text-[10px] font-semibold text-[#7C3AED]">
                      {days}d {hours}h left
                    </span>
                  </div>

                  <div className="px-3.5 py-2.5 rounded-xl bg-white border border-[#EAECEF] flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xl tracking-widest text-[#111827]">
                      {otp.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyOtp(otp.code)}
                      className="px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenEmail(otp.emailId)}
                        className="font-semibold text-[#2563EB] hover:underline"
                      >
                        Open Email
                      </button>
                      {otp.verificationUrl && (
                        <a
                          href={otp.verificationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#111827] hover:underline"
                        >
                          Verify <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteOtp(otp.id)}
                      className="text-[#9CA3AF] hover:text-[#BE123C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Priority Highlighted Emails */}
      <div>
        <h2 className="text-sm font-bold text-[#111827] mb-3">AI Priority Inbox ({priorityEmails.length})</h2>
        {priorityEmails.length === 0 ? (
          <p className="text-xs text-[#6B7280]">No high-priority emails detected yet.</p>
        ) : (
          <div className="divide-y divide-[#F3F4F6] border border-[#EAECEF] rounded-2xl overflow-hidden">
            {priorityEmails.map((em) => (
              <div
                key={em.id}
                onClick={() => onOpenEmail(em.id)}
                className="px-4 py-3 hover:bg-[#F9FAFB] cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar name={em.fromName} seed={em.fromAddress} size={34} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#111827] truncate">{em.subject}</p>
                    <p className="text-[11px] text-[#6B7280] truncate">{em.fromName} • {em.snippet}</p>
                  </div>
                </div>
                <span className="text-[11px] text-[#9CA3AF] shrink-0">{formatRelativeTime(em.receivedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
