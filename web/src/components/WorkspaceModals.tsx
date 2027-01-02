import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, FolderPlus, HelpCircle, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import QRCode from 'qrcode';
import { SavedAccount, UserProfile } from '../lib/api';
import { UserAvatar } from './WorkspaceUtils';

export function CreateFolderModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, icon: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('folder');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate(name.trim(), icon);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-[380px] bg-white border border-[#EAECEF] rounded-2xl shadow-xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-bold text-base text-[#111827] flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#2563EB]" /> New Folder
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-[#6B7280] hover:text-[#111827]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Receipts, Projects, Alerts"
            className="w-full px-3.5 h-10 border border-[#E2E5EB] rounded-xl text-sm outline-none focus:border-[#3B82F6]"
          />
          <select
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            className="w-full px-3.5 h-10 border border-[#E2E5EB] rounded-xl text-sm outline-none"
          >
            <option value="folder">Folder</option>
            <option value="briefcase">Work / Briefcase</option>
            <option value="user">Personal</option>
            <option value="key">OTPs / Keys</option>
            <option value="star">Important / Star</option>
          </select>
          <button type="submit" disabled={saving} className="w-full h-10 compose-btn-glossy text-white text-sm font-semibold">
            {saving ? 'Creating...' : 'Create Folder'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SettingsModal({
  user,
  accounts,
  onClose,
  onSwitchAccount,
  onAddAccount,
  onTestNotification,
  onDeleteAccount,
}: {
  user: UserProfile;
  accounts: SavedAccount[];
  onClose: () => void;
  onSwitchAccount: (id: string) => void;
  onAddAccount: () => void;
  onTestNotification: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, user.expiresAt - nowSec);
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-[500px] bg-white border border-[#EAECEF] rounded-2xl shadow-xl overflow-hidden max-h-[88vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-[#EAECEF] flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-[#111827]">Settings</h3>
            <p className="text-[11px] text-[#6B7280]">My Mail v1.0.1 • Free Plan</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#6B7280] hover:text-[#111827]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Account Activity & Retention (ONLY here inside Settings) */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A]" /> Account Activity &amp; Retention
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold">
                Auto-Refreshed
              </span>
            </div>
            <p className="text-xs text-[#475569]">
              Active • Auto-refreshes silently whenever you use My Mail •{' '}
              <strong>{days}d {hours}h</strong> remaining before inactivity recycle.
            </p>
            <p className="text-[11px] text-[#64748B]">
              OTP verification codes auto-expire and wipe cleanly after <strong>5 days</strong>.
            </p>
          </div>

          {/* Linked Multi-Mail Accounts */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#111827]">Linked @itsalok.in Accounts ({accounts.length})</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onAddAccount();
                }}
                className="text-xs font-semibold text-[#2563EB] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Account
              </button>
            </div>
            <div className="divide-y divide-[#F3F4F6] border border-[#EAECEF] rounded-xl overflow-hidden">
              {accounts.map((acc) => (
                <div
                  key={acc.user.id}
                  onClick={() => {
                    onSwitchAccount(acc.user.id);
                    onClose();
                  }}
                  className="px-3.5 py-2.5 flex items-center justify-between hover:bg-[#F9FAFB] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserAvatar name={acc.user.fullName} seed={acc.user.email} size={32} />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111827] truncate">{acc.user.fullName}</p>
                      <p className="text-[11px] text-[#6B7280] truncate">{acc.user.email}</p>
                    </div>
                  </div>
                  {acc.user.id === user.id && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8]">
                      Active
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Notifications */}
          <button
            type="button"
            onClick={onTestNotification}
            className="w-full px-4 py-2.5 rounded-xl border border-[#EAECEF] hover:bg-[#F9FAFB] text-xs font-semibold text-[#111827] flex items-center justify-between"
          >
            <span className="inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#2563EB]" /> Enable &amp; Test Browser Notifications
            </span>
            <span className="text-[#2563EB]">Test</span>
          </button>

          {/* Danger Zone */}
          <div className="pt-2 border-t border-[#EAECEF]">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full py-2.5 rounded-xl bg-[#FFE4E6] text-[#BE123C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FECDD3]"
              >
                <Trash2 className="w-3.5 h-3.5" /> Permanently Delete {user.email}
              </button>
            ) : (
              <button
                type="button"
                onClick={onDeleteAccount}
                className="w-full py-2.5 rounded-xl bg-[#E11D48] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Confirm Permanent Wipe &amp; Release Handle
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SupportModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-[440px] bg-white border border-[#EAECEF] rounded-2xl shadow-xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base text-[#111827] flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#2563EB]" /> My Mail Help &amp; Shortcuts
          </h3>
          <button type="button" onClick={onClose} className="p-1 text-[#6B7280] hover:text-[#111827]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-2 text-xs text-[#4B5563]">
          <p>• <strong>100% Free Forever:</strong> Create multiple @itsalok.in mailboxes with 50 MB free storage each.</p>
          <p>• <strong>Instant Internal Delivery:</strong> Sending between any @itsalok.in addresses delivers in under 1 second with attachments.</p>
          <p>• <strong>Keyboard Shortcuts:</strong> Press <kbd className="px-1.5 py-0.5 bg-[#F3F4F6] rounded">⌘K</kbd> / <kbd className="px-1.5 py-0.5 bg-[#F3F4F6] rounded">Ctrl+K</kbd> for quick global search.</p>
          <p>• <strong>Android App:</strong> <a href="https://github.com/ikykalok/mail/releases/latest" target="_blank" rel="noopener noreferrer" className="text-[#2563EB] font-semibold underline">Download latest APK (v1.0.1)</a></p>
        </div>
      </div>
    </div>
  );
}

export function QrModal({ email, onClose }: { email: string; onClose: () => void }) {
  const [dataUrl, setDataUrl] = useState('');
  useEffect(() => {
    QRCode.toDataURL(email, { width: 220, margin: 2 }).then(setDataUrl);
  }, [email]);
  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-[320px] bg-white border border-[#EAECEF] rounded-2xl shadow-xl p-5 text-center" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-bold text-base text-[#111827]">Share Email QR</h3>
        <p className="text-xs text-[#6B7280] mt-0.5">{email}</p>
        <div className="mt-4 inline-block p-3 rounded-xl border border-[#EAECEF] bg-[#FAFAFB]">
          {dataUrl && <img src={dataUrl} alt={email} className="w-44 h-44" />}
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full h-9 rounded-xl bg-[#111827] text-white text-xs font-semibold">
          Close
        </button>
      </div>
    </div>
  );
}
