import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, KeyRound, Trash2 } from 'lucide-react';
import { OtpEntry } from '../lib/api';
import { formatRemainingCountdown } from './neo/NeoPrimitives';

interface OtpVaultTabProps {
  otps: OtpEntry[];
  onCopyOtp: (code: string) => void;
  onOpenEmail: (emailId: string) => void;
  onDeleteOtp: (id: string) => void;
}

export function OtpVaultTab({ otps, onCopyOtp, onOpenEmail, onDeleteOtp }: OtpVaultTabProps) {
  const [nowEpoch, setNowEpoch] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const t = setInterval(() => setNowEpoch(Math.floor(Date.now() / 1000)), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="space-y-4">
      <div className="neo-card p-4 bg-[#E8E0FF] flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg">5-Day OTP Vault</h2>
          <p className="text-xs font-semibold text-[#3F3F46]">
            Auto-extracted verification codes wipe cleanly after 5 days.
          </p>
        </div>
        <div className="w-10 h-10 rounded-full bg-[#FFE14D] border-2 border-[#111111] flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 stroke-[2.3]" />
        </div>
      </div>

      {otps.length === 0 ? (
        <div className="neo-card p-8 text-center">
          <p className="font-display font-bold text-base">No active OTPs right now</p>
          <p className="mt-1 text-xs font-semibold text-[#71717A]">
            Verification codes sent to your @itsalok.in address automatically appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {otps.map((otp) => {
            const cd = formatRemainingCountdown(otp.expiresAt, nowEpoch);
            const spaced = otp.code.split('').join(' ');
            const urgent = cd.days < 1;

            return (
              <div key={otp.id} className="neo-card p-4 bg-[#FFFFFF]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm truncate">{otp.senderName}</p>
                    <p className="text-xs font-medium text-[#71717A] truncate">{otp.subject}</p>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 border-2 border-[#111111] rounded-full text-[11px] font-bold ${
                      urgent ? 'bg-[#FFE0E6]' : 'bg-[#9CE0EE]'
                    }`}
                  >
                    Expires in {cd.days}d {cd.hours}h
                  </span>
                </div>

                <div className="mt-3 p-3.5 bg-[#FFF3B0] border-2 border-[#111111] rounded-2xl flex items-center justify-between gap-3">
                  <span className="font-mono font-bold text-2xl tracking-widest text-[#111111]">
                    {spaced}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopyOtp(otp.code)}
                    className="px-4 py-2 bg-[#FFE14D] text-xs font-bold neo-btn-sm inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 stroke-[2.5]" /> Copy
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEmail(otp.emailId)}
                      className="text-xs font-bold underline underline-offset-4 hover:opacity-75"
                    >
                      View Email
                    </button>
                    {otp.verificationUrl && (
                      <a
                        href={otp.verificationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 bg-[#E8E0FF] border-2 border-[#111111] rounded-full text-xs font-bold"
                      >
                        Verify Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteOtp(otp.id)}
                    className="p-1.5 rounded-full hover:bg-[#FFE0E6] text-[#111111]"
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
