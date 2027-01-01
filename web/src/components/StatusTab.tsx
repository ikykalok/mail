import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChevronRight, Download, LogOut, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { UserProfile, UserStats } from '../lib/api';
import { formatRemainingCountdown, PastelAvatar } from './PaperPrimitives';

interface StatusTabProps {
  user: UserProfile;
  stats: UserStats;
  activityDays: string[];
  onHeartbeat: () => Promise<void>;
  onTestNotification: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onLogout: () => void;
}

const WEEK_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function StatusTab({
  user,
  stats,
  activityDays,
  onHeartbeat,
  onTestNotification,
  onDeleteAccount,
  onLogout,
}: StatusTabProps) {
  const [nowEpoch, setNowEpoch] = useState(() => Math.floor(Date.now() / 1000));
  const [resetting, setResetting] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNowEpoch(Math.floor(Date.now() / 1000)), 15_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!qrOpen) return;
    QRCode.toDataURL(user.email, {
      width: 240,
      margin: 2,
      color: { dark: '#18181B', light: '#FFFFFF' },
    }).then(setQrDataUrl);
  }, [qrOpen, user.email]);

  const cd = formatRemainingCountdown(user.expiresAt, nowEpoch);

  const weekStrip = useMemo(() => {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    const activeSet = new Set(activityDays);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const isToday = d.toDateString() === today.toDateString();
      return {
        label: WEEK_LABELS[i],
        dayNum: d.getDate(),
        isToday,
        active: activeSet.has(key) || isToday,
      };
    });
  }, [activityDays]);

  const handleReset = async () => {
    setResetting(true);
    try {
      await onHeartbeat();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-[560px] mx-auto">
      {/* 7-Day Activity Strip */}
      <div className="paper-card px-4 py-3.5">
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekStrip.map((d) => (
            <div key={d.label} className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-semibold tracking-wider text-[#9A9AA3]">{d.label}</span>
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  d.isToday
                    ? 'bg-[#18181B] text-[#FFFFFF]'
                    : d.active
                      ? 'bg-[#FFF4B8] text-[#18181B]'
                      : 'text-[#6E6E77]'
                }`}
              >
                {d.dayNum}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Keep-Alive Countdown Card */}
      <div className="paper-card paper-glow p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-[#18181B]">
              7-Day Activity Timer
            </h2>
            <p className="text-xs text-[#6E6E77] mt-0.5">
              Inactive handles recycle after 7 days so names stay fresh.
            </p>
          </div>
          <span className="font-hand font-semibold text-base px-3 py-0.5 bg-[#FFF4B8] rounded-md -rotate-2 shrink-0">
            Open anytime to reset!
          </span>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <PastelAvatar name={user.fullName} seed={user.email} size={44} />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-[#18181B] truncate">{user.fullName}</p>
            <p className="text-xs text-[#6E6E77] truncate">{user.email}</p>
          </div>
        </div>

        {/* 3 Soft Pastel Rounded Countdown Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#FFF4B8] py-3.5 text-center">
            <p className="font-mono font-bold text-3xl text-[#18181B]">
              {String(cd.days).padStart(2, '0')}
            </p>
            <p className="text-[11px] font-semibold text-[#5C4B00] mt-1">Days</p>
          </div>
          <div className="rounded-2xl bg-[#ECE6FF] py-3.5 text-center">
            <p className="font-mono font-bold text-3xl text-[#18181B]">
              {String(cd.hours).padStart(2, '0')}
            </p>
            <p className="text-[11px] font-semibold text-[#3F2D85] mt-1">Hours</p>
          </div>
          <div className="rounded-2xl bg-[#FFE4E6] py-3.5 text-center">
            <p className="font-mono font-bold text-3xl text-[#18181B]">
              {String(cd.minutes).padStart(2, '0')}
            </p>
            <p className="text-[11px] font-semibold text-[#881337] mt-1">Minutes</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="mt-5 w-full h-[52px] paper-btn-primary font-semibold text-sm inline-flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4" />
          {resetting ? 'Resetting Clock...' : 'Keep Active — Reset 7 Days'}
        </button>
      </div>

      {/* Minimal Stats Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="paper-card-soft p-3.5 text-center">
          <p className="font-mono font-bold text-xl text-[#18181B]">{stats.totalReceived}</p>
          <p className="text-[11px] font-medium text-[#6E6E77] mt-0.5">Emails</p>
        </div>
        <div className="paper-card-soft p-3.5 text-center">
          <p className="font-mono font-bold text-xl text-[#18181B]">{stats.activeOtpCount}</p>
          <p className="text-[11px] font-medium text-[#6E6E77] mt-0.5">Active OTPs</p>
        </div>
        <div className="paper-card-soft p-3.5 text-center">
          <p className="font-mono font-bold text-xl text-[#18181B]">{stats.trackersBlocked}</p>
          <p className="text-[11px] font-medium text-[#6E6E77] mt-0.5">Trackers Blocked</p>
        </div>
      </div>

      {/* Grouped Settings & Tools Card */}
      <div className="paper-card divide-y divide-[#F1EFEA] overflow-hidden">
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          className="w-full px-5 py-3.5 hover:bg-[#FCFAF8] text-sm font-semibold text-[#18181B] flex items-center justify-between transition-colors"
        >
          <span className="inline-flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#ECE6FF] text-[#3F2D85] flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </span>
            Share @itsalok.in QR Code
          </span>
          <ChevronRight className="w-4 h-4 text-[#9A9AA3]" />
        </button>

        <button
          type="button"
          onClick={onTestNotification}
          className="w-full px-5 py-3.5 hover:bg-[#FCFAF8] text-sm font-semibold text-[#18181B] flex items-center justify-between transition-colors"
        >
          <span className="inline-flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#FFF4B8] text-[#5C4B00] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </span>
            Notifications & Test Alert
          </span>
          <ChevronRight className="w-4 h-4 text-[#9A9AA3]" />
        </button>

        <a
          href="https://github.com/ikykalok/mail/releases/latest"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full px-5 py-3.5 hover:bg-[#FCFAF8] text-sm font-semibold text-[#18181B] flex items-center justify-between transition-colors"
        >
          <span className="inline-flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#E8F8EF] text-[#14532D] flex items-center justify-center">
              <Download className="w-4 h-4" />
            </span>
            Download Native Android APK (v1.0.0)
          </span>
          <ChevronRight className="w-4 h-4 text-[#9A9AA3]" />
        </a>

        <div className="px-5 py-3.5 flex items-center gap-2.5 bg-[#FCFAF8]">
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 py-2.5 text-xs font-semibold paper-btn-secondary inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex-1 py-2.5 rounded-full bg-[#FFE4E6] text-[#881337] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#FECDD3] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Account
            </button>
          ) : (
            <button
              type="button"
              onClick={onDeleteAccount}
              className="flex-1 py-2.5 rounded-full bg-[#E11D48] text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Confirm Permanent Wipe
            </button>
          )}
        </div>
      </div>

      {/* Minimalist QR Code Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#18181B]/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="paper-card p-6 bg-[#FFFFFF] w-full max-w-[340px] text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-lg text-[#18181B]">Your My Mail QR</h3>
            <p className="text-xs text-[#6E6E77] mt-1">{user.email}</p>
            <div className="mt-4 inline-block p-4 bg-[#FCFAF8] border border-[#ECE8E2] rounded-2xl">
              {qrDataUrl && <img src={qrDataUrl} alt={user.email} className="w-48 h-48 rounded-lg" />}
            </div>
            <button
              type="button"
              onClick={() => setQrOpen(false)}
              className="mt-5 w-full h-11 paper-btn-primary text-sm font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
