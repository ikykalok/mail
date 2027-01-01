import React, { useState } from 'react';
import { Copy, MoreVertical, RefreshCw, Search, Star, Trash2, MailOpen } from 'lucide-react';
import { EmailSummary } from '../lib/api';
import { formatRelativeTime, NeoAvatar } from './neo/NeoPrimitives';

interface InboxTabProps {
  emails: EmailSummary[];
  loading: boolean;
  filter: 'all' | 'unread' | 'otps' | 'starred';
  searchQuery: string;
  onFilterChange: (f: 'all' | 'unread' | 'otps' | 'starred') => void;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onOpenEmail: (id: string) => void;
  onCopyOtp: (code: string) => void;
  onToggleStar: (email: EmailSummary) => void;
  onToggleRead: (email: EmailSummary) => void;
  onDeleteEmail: (id: string) => void;
}

export function InboxTab({
  emails,
  loading,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onRefresh,
  onOpenEmail,
  onCopyOtp,
  onToggleStar,
  onToggleRead,
  onDeleteEmail,
}: InboxTabProps) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const filters: Array<{ id: 'all' | 'unread' | 'otps' | 'starred'; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread' },
    { id: 'otps', label: 'OTPs' },
    { id: 'starred', label: 'Starred' },
  ];

  return (
    <div className="space-y-4">
      {/* Search pill + circular yellow Refresh button (Image 1 right screen) */}
      <div className="flex items-center gap-2.5">
        <div className="flex-1 flex items-center gap-2.5 bg-[#FFFFFF] border-[2.5px] border-[#111111] rounded-full px-4 h-12 shadow-[3px_3px_0_#111111]">
          <Search className="w-5 h-5 shrink-0 stroke-[2.3]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search emails or OTPs..."
            className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-[#71717A]"
          />
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh inbox"
          className="w-12 h-12 shrink-0 rounded-full bg-[#FFE14D] border-[2.5px] border-[#111111] shadow-[3px_3px_0_#111111] flex items-center justify-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111111] transition-all"
        >
          <RefreshCw className={`w-5 h-5 stroke-[2.4] ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`px-4 py-1.5 text-xs font-bold border-2 border-[#111111] rounded-full transition-all ${
                active
                  ? 'bg-[#FFE14D] shadow-[2px_2px_0_#111111]'
                  : 'bg-[#FFFFFF] hover:bg-[#FAF6EE]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Email List Card with crisp black hairline dividers (Image 1 right screen) */}
      <div className="neo-card overflow-hidden">
        {emails.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-[#FFF3B0] border-2 border-[#111111] flex items-center justify-center">
              <MailOpen className="w-7 h-7 stroke-[2.2]" />
            </div>
            <h3 className="font-display font-bold text-lg">Your inbox is clean</h3>
            <p className="mt-1 text-xs font-semibold text-[#71717A]">
              Any email or OTP sent to your @itsalok.in address appears here in 1–2 seconds.
            </p>
          </div>
        ) : (
          <div className="divide-y-2 divide-[#111111]">
            {emails.map((email) => (
              <div
                key={email.id}
                className={`relative px-4 py-3.5 transition-colors cursor-pointer ${
                  email.isRead ? 'bg-[#FFFFFF] hover:bg-[#FAF6EE]' : 'bg-[#FFFDF0] hover:bg-[#FFF8D6]'
                }`}
                onClick={() => onOpenEmail(email.id)}
              >
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <NeoAvatar seed={email.fromAddress} size={44} />
                    {!email.isRead && (
                      <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#F26A6A] border-2 border-[#111111]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display font-bold text-[15px] truncate text-[#111111]">
                        {email.fromName}
                      </p>
                      <span className="shrink-0 text-[11px] font-bold text-[#71717A]">
                        {formatRelativeTime(email.receivedAt)}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-[#111111] truncate mt-0.5">{email.subject}</p>
                    <p className="text-xs font-medium text-[#52525B] truncate mt-0.5">{email.snippet}</p>

                    <div className="mt-2 flex items-center gap-2 flex-wrap">
                      {email.otpCode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCopyOtp(email.otpCode!);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#E8E0FF] hover:bg-[#FFE14D] border-2 border-[#111111] rounded-full text-xs font-bold shadow-[2px_2px_0_#111111]"
                        >
                          <span className="font-mono tracking-wider">{email.otpCode}</span>
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                      {email.isStarred && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFF3B0] border border-[#111111] rounded-full text-[11px] font-bold">
                          ★ Starred
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setMenuOpenId(menuOpenId === email.id ? null : email.id)}
                      className="p-1.5 rounded-full hover:bg-[#FAF6EE]"
                      aria-label="Email actions"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>

                    {menuOpenId === email.id && (
                      <div className="absolute right-0 top-8 z-30 w-40 bg-[#FFFFFF] border-2 border-[#111111] rounded-2xl shadow-[3px_3px_0_#111111] py-1 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onToggleStar(email);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#FFF3B0] text-left"
                        >
                          <Star className="w-3.5 h-3.5" />
                          {email.isStarred ? 'Unstar' : 'Star'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onToggleRead(email);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#FAF6EE] text-left"
                        >
                          <MailOpen className="w-3.5 h-3.5" />
                          {email.isRead ? 'Mark Unread' : 'Mark Read'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            onDeleteEmail(email.id);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#FFE0E6] text-left text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
