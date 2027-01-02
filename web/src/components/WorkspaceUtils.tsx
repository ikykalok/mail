import React from 'react';

const AVATAR_PALETTE = [
  { bg: '#DBEAFE', text: '#1D4ED8' },
  { bg: '#EDE9FE', text: '#6D28D9' },
  { bg: '#DCFCE7', text: '#15803D' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#FFE4E6', text: '#BE123C' },
  { bg: '#E0F2FE', text: '#0369A1' },
];

export function UserAvatar({
  name,
  seed,
  avatarUrl,
  size = 38,
  className = '',
}: {
  name: string;
  seed: string;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
}) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-full object-cover border border-[#EAECEF] bg-[#F3F4F6] ${className}`}
      />
    );
  }
  let hash = 0;
  const s = seed || name || 'M';
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  const tone = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
  const initials =
    (name || seed || 'M')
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
      className={`shrink-0 rounded-full flex items-center justify-center font-semibold text-xs select-none ${className}`}
    >
      {initials}
    </div>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#111827] text-white text-xs font-medium rounded-xl shadow-[0_10px_30px_rgba(17,24,39,0.22)]">
      {message}
    </div>
  );
}

export function formatRelativeTime(epochSec: number): string {
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - epochSec);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) {
    const h = Math.floor(diff / 3600);
    return h === 1 ? '1 hour ago' : `${h} hours ago`;
  }
  const d = Math.floor(diff / 86400);
  return d === 1 ? '1 day ago' : `${d} days ago`;
}

export function formatFullTimestamp(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  return d.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}
