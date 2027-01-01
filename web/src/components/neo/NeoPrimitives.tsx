import React from 'react';

export function NeoAvatar({ seed, size = 44 }: { seed: string; size?: number }) {
  // Deterministic crisp monochrome line-art avatar matching Image 1 style
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const hasGlasses = hash % 3 === 0;
  const hairType = hash % 3;
  const smileType = hash % 2;

  return (
    <div
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full border-[2.5px] border-[#111111] bg-[#FFFFFF] flex items-center justify-center overflow-hidden"
    >
      <svg viewBox="0 0 48 48" className="w-full h-full">
        {/* Shoulders */}
        <path
          d="M11 45 C12 36, 36 36, 37 45"
          fill="none"
          stroke="#111111"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Face */}
        <circle cx="24" cy="23" r="10.5" fill="#FFFFFF" stroke="#111111" strokeWidth="2.2" />
        {/* Hair */}
        {hairType === 0 && (
          <path
            d="M13 21 C13 11, 35 11, 35 21 C31 16, 17 16, 13 21 Z"
            fill="#111111"
          />
        )}
        {hairType === 1 && (
          <path
            d="M14 20 C14 10, 34 10, 34 20 M16 14 L20 10 L24 14 L28 10 L32 14"
            fill="none"
            stroke="#111111"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {hairType === 2 && (
          <path
            d="M13 22 C13 10, 35 10, 35 22"
            fill="none"
            stroke="#111111"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        )}
        {/* Eyes / Glasses */}
        {hasGlasses ? (
          <g>
            <circle cx="20" cy="23" r="3" fill="none" stroke="#111111" strokeWidth="1.8" />
            <circle cx="28" cy="23" r="3" fill="none" stroke="#111111" strokeWidth="1.8" />
            <line x1="23" y1="23" x2="25" y2="23" stroke="#111111" strokeWidth="1.8" />
          </g>
        ) : (
          <g>
            <circle cx="20" cy="23" r="1.4" fill="#111111" />
            <circle cx="28" cy="23" r="1.4" fill="#111111" />
          </g>
        )}
        {/* Smile */}
        {smileType === 0 ? (
          <path d="M20.5 27.5 Q24 30.5 27.5 27.5" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
        ) : (
          <path d="M21 28 L27 28" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
}

export function NeoToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#FFE14D] text-[#111111] font-bold text-sm neo-btn-sm whitespace-nowrap">
      {message}
    </div>
  );
}

export function formatRelativeTime(epochSec: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - epochSec);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatRemainingCountdown(expiresAtEpoch: number, nowEpoch: number) {
  const diff = Math.max(0, expiresAtEpoch - nowEpoch);
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  return { days, hours, minutes, diff };
}
