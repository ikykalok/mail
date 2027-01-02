import React, { useState } from 'react';
import { ArrowDownWideNarrow, FileText, Image, Paperclip, Plus } from 'lucide-react';
import { EmailSummary } from '../lib/api';
import { formatRelativeTime, getTimeGreeting, UserAvatar } from './WorkspaceUtils';

interface EmailListColumnProps {
  firstName: string;
  sectionLabel: string;
  emails: EmailSummary[];
  totalCount: number;
  unreadCount: number;
  otpCount: number;
  selectedId: string | null;
  filter: 'all' | 'unread' | 'otps' | 'others' | 'attachments';
  sort: 'newest' | 'oldest' | 'unread' | 'attachments';
  onFilterChange: (f: 'all' | 'unread' | 'otps' | 'others' | 'attachments') => void;
  onSortChange: (s: 'newest' | 'oldest' | 'unread' | 'attachments') => void;
  onSelectEmail: (email: EmailSummary) => void;
  onCopyOtp: (code: string) => void;
}

export function EmailListColumn({
  firstName,
  sectionLabel,
  emails,
  totalCount,
  unreadCount,
  otpCount,
  selectedId,
  filter,
  sort,
  onFilterChange,
  onSortChange,
  onSelectEmail,
  onCopyOtp,
}: EmailListColumnProps) {
  const [sortOpen, setSortOpen] = useState(false);

  return (
    <section className="w-full lg:w-[360px] shrink-0 bg-[#FFFFFF] border-r border-[#EAECEF] flex flex-col h-full">
      {/* Greeting Header */}
      <div className="px-4 pt-4 pb-3 border-b border-[#F3F4F6]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display font-bold text-[17px] text-[#111827] truncate">
              {sectionLabel === 'Inbox' ? `${getTimeGreeting()}. ${firstName}` : sectionLabel}
            </h2>
            <span className="h-4 w-px bg-[#E5E7EB] shrink-0" />
            <span className="text-xs font-medium text-[#6B7280] shrink-0">
              {totalCount} {totalCount === 1 ? 'Email' : 'Emails'}
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((v) => !v)}
              title="Sort emails"
              className="p-1.5 rounded-lg border border-[#EAECEF] text-[#6B7280] hover:text-[#111827] hover:bg-[#F9FAFB]"
            >
              <ArrowDownWideNarrow className="w-4 h-4" />
            </button>
            {sortOpen && (
              <div className="absolute right-0 top-9 z-30 w-44 bg-white border border-[#EAECEF] rounded-xl shadow-[0_12px_28px_rgba(17,24,39,0.10)] py-1 text-xs font-medium">
                {[
                  { id: 'newest' as const, label: 'Newest First' },
                  { id: 'oldest' as const, label: 'Oldest First' },
                  { id: 'unread' as const, label: 'Unread First' },
                  { id: 'attachments' as const, label: 'Has Attachments' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSortOpen(false);
                      onSortChange(opt.id);
                    }}
                    className={`w-full px-3 py-2 text-left hover:bg-[#F3F4F6] ${
                      sort === opt.id ? 'font-semibold text-[#2563EB]' : 'text-[#374151]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Segmented Filter Pill Container */}
        <div className="mt-3 p-1 bg-[#F3F4F6] rounded-xl flex items-center gap-1">
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
              filter === 'all' ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            All Mails
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('unread')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
              filter === 'unread' ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            Unread ({unreadCount})
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('otps')}
            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition-all ${
              filter === 'otps' ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            OTPs ({otpCount})
          </button>
          <button
            type="button"
            onClick={() => onFilterChange(filter === 'attachments' ? 'all' : 'attachments')}
            title="Filter emails with attachments"
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
              filter === 'attachments' ? 'bg-white text-[#2563EB] shadow-sm' : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            {filter === 'attachments' ? <Paperclip className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Email Rows */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#F3F4F6]">
        {emails.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-semibold text-[#111827]">No emails in this view</p>
            <p className="mt-1 text-xs text-[#6B7280]">
              Compose a message or send mail to your @itsalok.in address.
            </p>
          </div>
        ) : (
          emails.map((email) => {
            const active = selectedId === email.id;
            const visibleAtts = email.attachments?.slice(0, 2) || [];
            const extraAttCount = Math.max(0, (email.attachments?.length || 0) - 2);

            return (
              <div
                key={email.id}
                onClick={() => onSelectEmail(email)}
                className={`px-4 py-3.5 cursor-pointer transition-colors ${
                  active ? 'bg-[#F3F4F6]/80' : 'bg-[#FFFFFF] hover:bg-[#F9FAFB]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <UserAvatar name={email.fromName} seed={email.fromAddress} size={38} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-semibold text-[#111827] truncate">
                          {email.folder === 'sent' ? `To: ${email.toAddress}` : email.fromName}
                        </span>
                        {!email.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#22C55E] shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] text-[#9CA3AF] shrink-0">
                        {formatRelativeTime(email.receivedAt)}
                      </span>
                    </div>

                    <p className="text-[13px] font-semibold text-[#111827] truncate mt-0.5">
                      {email.subject}
                    </p>
                    <p className="text-xs text-[#6B7280] truncate mt-0.5">{email.snippet}</p>

                    {(email.otpCode || visibleAtts.length > 0) && (
                      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                        {email.otpCode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCopyOtp(email.otpCode!);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F0FF] border border-[#EDE4FF] text-[#7C3AED] text-[11px] font-semibold hover:bg-[#EDE4FF]"
                          >
                            <span className="font-mono">{email.otpCode}</span>
                            <span>• Copy</span>
                          </button>
                        )}
                        {visibleAtts.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#374151] max-w-[130px]"
                          >
                            {att.contentType.startsWith('image/') ? (
                              <Image className="w-3 h-3 text-[#6B7280] shrink-0" />
                            ) : (
                              <FileText className="w-3 h-3 text-[#6B7280] shrink-0" />
                            )}
                            <span className="truncate">{att.filename}</span>
                          </span>
                        ))}
                        {extraAttCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#6B7280]">
                            +{extraAttCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
