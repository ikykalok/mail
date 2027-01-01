import React, { useState } from 'react';
import { Copy, MailOpen, MoreVertical, RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import { EmailSummary } from '../lib/api';
import { formatRelativeTime, PastelAvatar } from './PaperPrimitives';

interface InboxTabProps {
  emails: EmailSummary[];
  userEmail: string;
  selectedId: string | null;
  loading: boolean;
  filter: 'all' | 'unread' | 'otps' | 'starred';
  searchQuery: string;
  onFilterChange: (f: 'all' | 'unread' | 'otps' | 'starred') => void;
  onSearchChange: (q: string) => void;
  onRefresh: () => void;
  onOpenEmail: (id: string) => void;
  onCopyOtp: (code: string) => void;
  onCopyAddress: () => void;
  onToggleStar: (email: EmailSummary) => void;
  onToggleRead: (email: EmailSummary) => void;
  onDeleteEmail: (id: string) => void;
}

export function InboxTab({
  emails,
  userEmail,
  selectedId,
  loading,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onRefresh,
  onOpenEmail,
  onCopyOtp,
  onCopyAddress,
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
    <div className="space-y-3.5">
      {/* Search Pill + Refresh */}
      <div className="flex items-center gap-2">
        <div className="flex-1 paper-input flex items-center px-4 h-11 gap-2.5 rounded-full">
          <Search className="w-4 h-4 shrink-0 text-[#6E6E77] stroke-[1.8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search emails or OTPs..."
            className="w-full bg-transparent text-sm font-medium text-[#18181B] outline-none placeholder:text-[#9A9AA3]"
          />
        </div>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh inbox"
          className="w-11 h-11 shrink-0 paper-btn-secondary flex items-center justify-center"
        >
          <RefreshCw className={`w-4 h-4 text-[#18181B] stroke-[1.8] ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
                active
                  ? 'bg-[#18181B] text-[#FFFFFF]'
                  : 'bg-[#F7F4F0] text-[#6E6E77] hover:text-[#18181B]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Email List Card */}
      <div className="paper-card overflow-hidden">
        {emails.length === 0 ? (
          <div className="px-6 py-12 flex flex-col items-center text-center paper-glow">
            <div className="px-5 py-4 bg-[#FFF4B8] -rotate-2 rounded-md shadow-[0_8px_20px_rgba(24,24,27,0.06)] max-w-[230px]">
              <p className="font-hand font-semibold text-2xl leading-tight text-[#18181B]">
                Waiting for your first mail...
              </p>
            </div>

            <svg viewBox="0 0 80 72" className="w-14 h-12 my-3">
              <path
                d="M 52 6 C 36 16, 28 32, 34 56"
                fill="none"
                stroke="#18181B"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M 27 49 L 34 58 L 41 48"
                fill="none"
                stroke="#18181B"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <button
              type="button"
              onClick={onCopyAddress}
              className="px-5 py-2.5 text-xs font-semibold paper-btn-primary inline-flex items-center gap-2"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy {userEmail}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F1EFEA]">
            {emails.map((email) => {
              const isSelected = selectedId === email.id;
              return (
                <div
                  key={email.id}
                  className={`relative px-4 py-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#FCFAF8]'
                      : email.isRead
                        ? 'bg-[#FFFFFF] hover:bg-[#FCFAF8]'
                        : 'bg-[#FFFFFF] hover:bg-[#FCFAF8]'
                  }`}
                  onClick={() => onOpenEmail(email.id)}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative">
                      <PastelAvatar name={email.fromName} seed={email.fromAddress} size={42} />
                      {!email.isRead && (
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F26A6A] ring-2 ring-[#FFFFFF]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-[14px] truncate ${
                            email.isRead ? 'font-semibold text-[#18181B]' : 'font-bold text-[#18181B]'
                          }`}
                        >
                          {email.fromName}
                        </p>
                        <span className="shrink-0 text-[11px] font-medium text-[#9A9AA3]">
                          {formatRelativeTime(email.receivedAt)}
                        </span>
                      </div>

                      <p className="text-[13px] font-semibold text-[#18181B] truncate mt-0.5">
                        {email.subject}
                      </p>
                      <p className="text-xs text-[#6E6E77] truncate mt-0.5">{email.snippet}</p>

                      {(email.otpCode || email.isStarred) && (
                        <div className="mt-2.5 flex items-center gap-2 flex-wrap">
                          {email.otpCode && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onCopyOtp(email.otpCode!);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#ECE6FF] hover:bg-[#E1D8FF] text-[#3F2D85] rounded-full text-xs font-semibold transition-colors"
                            >
                              <span className="font-mono tracking-wider">{email.otpCode}</span>
                              <span>• Copy</span>
                            </button>
                          )}
                          {email.isStarred && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#FFF4B8] text-[#5C4B00] rounded-full text-[11px] font-semibold">
                              ★ Starred
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setMenuOpenId(menuOpenId === email.id ? null : email.id)}
                        className="p-1.5 rounded-full text-[#9A9AA3] hover:text-[#18181B] hover:bg-[#F7F4F0]"
                        aria-label="Email actions"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {menuOpenId === email.id && (
                        <div className="absolute right-0 top-8 z-30 w-40 bg-[#FFFFFF] border border-[#ECE8E2] rounded-2xl shadow-[0_10px_28px_rgba(24,24,27,0.10)] py-1.5 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onToggleStar(email);
                            }}
                            className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-[#FCFAF8] text-left text-[#18181B]"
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
                            className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-[#FCFAF8] text-left text-[#18181B]"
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
                            className="w-full px-3.5 py-2 flex items-center gap-2 hover:bg-[#FFE4E6]/60 text-left text-[#9F1239]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
