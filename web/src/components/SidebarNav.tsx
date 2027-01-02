import React, { useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckSquare,
  ChevronDown,
  FileText,
  Folder,
  Headphones,
  Inbox,
  KeyRound,
  MoreVertical,
  Plus,
  QrCode,
  Search,
  Send,
  Settings,
  Sparkles,
  Star,
  User,
  Copy,
} from 'lucide-react';
import { MailFolder, StorageInfo, UserProfile } from '../lib/api';
import { formatBytes, UserAvatar } from './WorkspaceUtils';

export type NavSection =
  | 'inbox'
  | 'sent'
  | 'drafts'
  | 'ai'
  | 'calendar'
  | 'tasks'
  | `folder:${string}`;

interface SidebarNavProps {
  user: UserProfile;
  activeNav: NavSection;
  unreadCount: number;
  folders: MailFolder[];
  storage: StorageInfo;
  onSelectNav: (nav: NavSection) => void;
  onCompose: () => void;
  onOpenCommandPalette: () => void;
  onCreateFolder: () => void;
  onOpenSupport: () => void;
  onOpenSettings: () => void;
  onCopyEmail: () => void;
  onShowQr: () => void;
  onAddAccount: () => void;
}

function FolderIcon({ name }: { name: string }) {
  switch (name) {
    case 'key':
      return <KeyRound className="w-4 h-4 text-[#6B7280]" />;
    case 'user':
      return <User className="w-4 h-4 text-[#6B7280]" />;
    case 'briefcase':
      return <Briefcase className="w-4 h-4 text-[#6B7280]" />;
    case 'star':
      return <Star className="w-4 h-4 text-[#6B7280]" />;
    default:
      return <Folder className="w-4 h-4 text-[#6B7280]" />;
  }
}

export function SidebarNav({
  user,
  activeNav,
  unreadCount,
  folders,
  storage,
  onSelectNav,
  onCompose,
  onOpenCommandPalette,
  onCreateFolder,
  onOpenSupport,
  onOpenSettings,
  onCopyEmail,
  onShowQr,
  onAddAccount,
}: SidebarNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const generalItems: Array<{ id: NavSection; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'inbox', label: 'Inbox', icon: <Inbox className="w-4 h-4" />, badge: unreadCount > 0 ? unreadCount : undefined },
    { id: 'sent', label: 'Sent', icon: <Send className="w-4 h-4" /> },
    { id: 'drafts', label: 'Drafts', icon: <FileText className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Features', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
    { id: 'tasks', label: 'Tasks & To-dos', icon: <CheckSquare className="w-4 h-4" /> },
  ];

  const pct = Math.min(100, Math.max(2, Math.round((storage.usedBytes / Math.max(1, storage.limitBytes)) * 100)));

  return (
    <aside className="w-[238px] shrink-0 bg-[#FFFFFF] border-r border-[#EAECEF] flex flex-col justify-between p-3.5 overflow-y-auto">
      <div className="space-y-3.5">
        {/* Active Account Card */}
        <div className="relative flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-[#EAECEF] bg-[#FFFFFF]">
          <div
            onClick={onCopyEmail}
            title="Click to copy email address"
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          >
            <UserAvatar
              name={user.fullName}
              seed={user.email}
              avatarUrl={user.avatarUrl}
              size={34}
            />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#111827] truncate leading-tight">{user.fullName}</p>
              <p className="text-[11px] text-[#6B7280] truncate">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-1 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Account menu"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-12 z-40 w-44 bg-white border border-[#EAECEF] rounded-xl shadow-[0_12px_32px_rgba(17,24,39,0.12)] py-1.5 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onCopyEmail();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#F3F4F6] text-left"
              >
                <Copy className="w-3.5 h-3.5 text-[#6B7280]" /> Copy Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onShowQr();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#F3F4F6] text-left"
              >
                <QrCode className="w-3.5 h-3.5 text-[#6B7280]" /> Show QR Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onAddAccount();
                }}
                className="w-full px-3 py-2 flex items-center gap-2 hover:bg-[#F3F4F6] text-left"
              >
                <Plus className="w-3.5 h-3.5 text-[#6B7280]" /> Add Another Mail
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Search ⌘K */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="w-full flex items-center justify-between px-3 h-9 rounded-xl border border-[#EAECEF] bg-[#FFFFFF] hover:bg-[#F9FAFB] text-xs text-[#9CA3AF] transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>Search here...</span>
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold bg-[#F3F4F6] text-[#6B7280] rounded">
            ⌘k
          </kbd>
        </button>

        {/* Signature Glossy Blue Compose Email Button */}
        <button
          type="button"
          onClick={onCompose}
          className="w-full h-10 compose-btn-glossy text-white text-[13px] font-semibold flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4 stroke-[2.2]" />
          <span>Compose email</span>
        </button>

        {/* General Navigation */}
        <div>
          <p className="px-2 mb-1.5 text-[11px] font-medium text-[#9CA3AF]">General</p>
          <div className="space-y-0.5">
            {generalItems.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNav(item.id)}
                  className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between text-[13px] transition-colors ${
                    active
                      ? 'bg-[#F3F4F6] text-[#111827] font-semibold'
                      : 'text-[#4B5563] hover:bg-[#F9FAFB] font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span className={active ? 'text-[#111827]' : 'text-[#6B7280]'}>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-[#E5E7EB] text-[#111827]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Folders */}
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <p className="text-[11px] font-medium text-[#9CA3AF]">Folders</p>
            <button
              type="button"
              onClick={onCreateFolder}
              title="Create custom folder"
              className="p-0.5 rounded text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {folders.map((folder) => {
              const navId: NavSection = `folder:${folder.id}`;
              const active = activeNav === navId;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => onSelectNav(navId)}
                  className={`w-full px-2 py-1.5 rounded-xl flex items-center justify-between text-[13px] transition-colors ${
                    active
                      ? 'bg-[#F3F4F6] text-[#111827] font-semibold'
                      : 'text-[#4B5563] hover:bg-[#F9FAFB] font-medium'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <ChevronDown className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                    <FolderIcon name={folder.icon} />
                    <span className="truncate">{folder.name}</span>
                  </span>
                  {folder.count > 0 && (
                    <span className="text-[11px] text-[#9CA3AF] font-medium">{folder.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Support, Settings & Free Storage Meter */}
      <div className="pt-4 space-y-2">
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={onOpenSupport}
            className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[#4B5563] hover:bg-[#F9FAFB]"
          >
            <Headphones className="w-4 h-4 text-[#6B7280]" />
            <span>Support</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-[13px] font-medium text-[#4B5563] hover:bg-[#F9FAFB]"
          >
            <Settings className="w-4 h-4 text-[#6B7280]" />
            <span>Settings</span>
          </button>
        </div>

        {/* 100% Free Plan Storage Card (NO Go Pro / Upgrade paywall) */}
        <div className="p-3 rounded-xl border border-[#EAECEF] bg-[#FAFAFB]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#111827]">Total storage</span>
            <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-semibold">
              100% Free
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            <strong className="text-[#111827]">{formatBytes(storage.usedBytes)}</strong> used from{' '}
            {formatBytes(storage.limitBytes)}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#22C55E] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
