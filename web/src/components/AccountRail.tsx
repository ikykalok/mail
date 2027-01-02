import React from 'react';
import { LogOut, Plus } from 'lucide-react';
import { SavedAccount } from '../lib/api';
import { UserAvatar } from './WorkspaceUtils';

interface AccountRailProps {
  accounts: SavedAccount[];
  activeUserId: string;
  totalUnread: number;
  onSelectAccount: (userId: string) => void;
  onAddAccount: () => void;
  onLogoutCurrent: () => void;
}

export function AccountRail({
  accounts,
  activeUserId,
  totalUnread,
  onSelectAccount,
  onAddAccount,
  onLogoutCurrent,
}: AccountRailProps) {
  return (
    <aside className="w-[62px] shrink-0 bg-[#FFFFFF] border-r border-[#EAECEF] flex flex-col items-center justify-between py-3.5 select-none">
      <div className="flex flex-col items-center gap-3 w-full min-h-0 flex-1">
        {/* Exact uncropped new App Icon */}
        <img
          src="/app-icon.png"
          alt="My Mail"
          className="w-9 h-9 object-contain shrink-0"
        />

        {/* Total Unread Counter */}
        <div
          title={`${totalUnread} unread across ${accounts.length} account(s)`}
          className="w-10 py-1.5 rounded-xl bg-[#F3F4F6] border border-[#EAECEF] flex flex-col items-center justify-center shrink-0"
        >
          <span className="w-3 h-[2px] rounded-full bg-[#9CA3AF] mb-1" />
          <span className="text-[11px] font-bold text-[#111827] leading-none">{totalUnread}</span>
        </div>

        <div className="w-7 h-px bg-[#EAECEF] shrink-0" />

        {/* Unlimited Scrollable Multi-Account Stack (@itsalok.in + Gmail) */}
        <div className="flex flex-col items-center gap-2.5 overflow-y-auto px-1 py-1 w-full flex-1">
          {accounts.map((acc) => {
            const active = acc.user.id === activeUserId;
            const isGmail = acc.user.provider === 'gmail' || acc.user.email.endsWith('@gmail.com');
            return (
              <button
                key={acc.user.id}
                type="button"
                onClick={() => onSelectAccount(acc.user.id)}
                title={`${acc.user.fullName} (${acc.user.email})${isGmail ? ' • Gmail' : ' • Custom Mail'}`}
                className={`relative rounded-full transition-all shrink-0 ${
                  active ? 'ring-2 ring-[#2563EB] ring-offset-2' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <UserAvatar
                  name={acc.user.fullName}
                  seed={acc.user.email}
                  avatarUrl={acc.user.avatarUrl}
                  size={36}
                />
                {/* Tiny provider badge (Gmail vs @itsalok.in) */}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full text-[8px] font-bold flex items-center justify-center ring-2 ring-white ${
                    isGmail ? 'bg-[#EA4335] text-white' : 'bg-[#111827] text-white'
                  }`}
                >
                  {isGmail ? 'G' : 'M'}
                </span>
                {(acc.unreadCount ?? 0) > 0 && !active && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-2 ring-white" />
                )}
              </button>
            );
          })}

          {/* + Add Unlimited Account Button */}
          <button
            type="button"
            onClick={onAddAccount}
            title="Connect Gmail or add @itsalok.in mail"
            className="w-9 h-9 shrink-0 rounded-xl bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] flex items-center justify-center transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Sign-out Button */}
      <button
        type="button"
        onClick={onLogoutCurrent}
        title="Sign out of current account"
        className="mt-2 w-9 h-9 shrink-0 rounded-xl border border-[#EAECEF] hover:bg-[#F3F4F6] text-[#6B7280] hover:text-[#111827] flex items-center justify-center transition-colors"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </aside>
  );
}
