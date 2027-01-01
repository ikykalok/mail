import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, KeyRound, Star, Trash2 } from 'lucide-react';
import { OtpEntry } from '../lib/api';
import { formatRemainingCountdown } from './PaperPrimitives';

interface OtpVaultTabProps {
  otps: OtpEntry[];
  onCopyOtp: (code: string) => void;
  onOpenEmail: (emailId: string) => void;
  onDeleteOtp: (id: string) => void;
}

const CARD_PASTELS = ['#ECE6FF', '#FFF4B8', '#F7F4F0', '#FFE4E6'];

export function OtpVaultTab({ otps, onCopyOtp, onOpenEmail, onDeleteOtp }: OtpVaultTabProps) {
  const [nowEpoch, setNowEpoch] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const t = setInterval(() => setNowEpoch(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-4">
      <div className="paper-card-soft p-5 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-[#18181B]">5-Day OTP Vault</h2>
          <p className="text-xs text-[#6E6E77] mt-0.5">
            Verification codes are auto-extracted and cleanly purged after 5 days.
          </p>
        </div>
        <div className="w-10 h-10 rounded-full bg-[#ECE6FF] text-[#3F2D85] flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 stroke-[1.8]" />
        </div>
      </div>

      {otps.length === 0 ? (
        <div className="paper-card p-10 text-center paper-glow">
          <div className="inline-block px-5 py-3 bg-[#ECE6FF] -rotate-2 rounded-md mb-3">
            <p className="font-hand font-semibold text-2xl text-[#18181B]">All clear. Zero clutter.</p>
          </div>
          <p className="text-xs text-[#6E6E77]">
            Verification codes sent to your @itsalok.in address automatically appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {otps.map((otp, idx) => {
            const cd = formatRemainingCountdown(otp.expiresAt, nowEpoch);
            const spaced = otp.code.split('').join(' ');
            const urgent = cd.days < 1;
            const bg = CARD_PASTELS[idx % CARD_PASTELS.length];

            return (
              <div
                key={otp.id}
                style={{ backgroundColor: bg }}
                className="rounded-[22px] border border-[#ECE8E2]/80 p-5 shadow-[0_8px_24px_rgba(24,24,27,0.04)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#F5B700] shrink-0" />
                        <p className="font-semibold text-sm text-[#18181B] truncate">{otp.senderName}</p>
                      </div>
                      <p className="text-xs text-[#6E6E77] truncate mt-0.5">{otp.subject}</p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        urgent ? 'bg-[#FFFFFF] text-[#9F1239]' : 'bg-[#FFFFFF]/80 text-[#18181B]'
                      }`}
                    >
                      Expires in {cd.days}d {cd.hours}h
                    </span>
                  </div>

                  <div className="mt-4 px-4 py-3.5 bg-[#FFFFFF]/85 rounded-2xl flex items-center justify-between gap-3">
                    <span className="font-mono font-bold text-2xl tracking-widest text-[#18181B]">
                      {spaced}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCopyOtp(otp.code)}
                      className="px-4 py-2 text-xs font-semibold paper-btn-primary inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Code
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenEmail(otp.emailId)}
                      className="text-xs font-semibold text-[#18181B] hover:underline underline-offset-4"
                    >
                      View Email
                    </button>
                    {otp.verificationUrl && (
                      <a
                        href={otp.verificationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 bg-[#FFFFFF]/80 hover:bg-[#FFFFFF] rounded-full text-xs font-semibold text-[#18181B]"
                      >
                        Verify Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteOtp(otp.id)}
                    className="p-1.5 rounded-full text-[#6E6E77] hover:text-[#9F1239] hover:bg-[#FFFFFF]/60"
                    aria-label="Delete OTP"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
