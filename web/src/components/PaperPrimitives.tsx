import React from 'react';

const PASTEL_TONES = [
  { bg: '#FFF4B8', text: '#5C4B00' },
  { bg: '#ECE6FF', text: '#3F2D85' },
  { bg: '#FFE4E6', text: '#881337' },
  { bg: '#E8F8EF', text: '#14532D' },
  { bg: '#F7F4F0', text: '#18181B' },
];

export function getPastelTone(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PASTEL_TONES[hash % PASTEL_TONES.length];
}

export function PastelAvatar({
  name,
  seed,
  size = 42,
}: {
  name: string;
  seed: string;
  size?: number;
}) {
  const tone = getPastelTone(seed || name);
  const initials = (name || seed || 'M')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'M';

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: tone.bg,
        color: tone.text,
      }}
      className="shrink-0 rounded-full border border-[#ECE8E2]/80 flex items-center justify-center font-bold text-sm tracking-tight select-none"
    >
      {initials}
    </div>
  );
}

export function PaperToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#18181B] text-[#FFFFFF] font-semibold text-xs rounded-full shadow-[0_10px_28px_rgba(24,24,27,0.18)] whitespace-nowrap">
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
