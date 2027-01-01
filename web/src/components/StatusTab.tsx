import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, Download, LogOut, QrCode, ShieldCheck, Trash2 } from 'lucide-react';
import QRCode from 'qrcode';
import { UserProfile, UserStats } from '../lib/api';
import { formatRemainingCountdown, NeoAvatar } from './neo/NeoPrimitives';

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
      color: { dark: '#111111', light: '#FFFFFF' },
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
    <div className="space-y-4">
      {/* 7-Day Activity Strip (Image 1 Left Screen) */}
      <div className="neo-card-sm bg-[#FFFFFF] px-3 py-3">
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekStrip.map((d) => (
            <div key={d.label} className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-bold tracking-wider text-[#52525B]">{d.label}</span>
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold ${
                  d.isToday
                    ? 'bg-[#F26A6A] text-[#FFFFFF] border-2 border-[#111111]'
                    : d.active
                      ? 'bg-[#FFF3B0] text-[#111111] border border-[#111111]'
                      : 'text-[#111111]'
                }`}
              >
                {d.dayNum}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Keep-Alive Countdown Hero Card (Image 1 Left Screen Days : Hours : Minutes) */}
      <div className="neo-card p-5 bg-[#FFFFFF]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg text-[#111111]">
              7-Day Activity Timer
            </h2>
            <p className="text-xs font-medium text-[#52525B] mt-0.5">
              Opening My Mail automatically resets your 7d 00h clock.
            </p>
          </div>
          <span className="shrink-0 px-2.5 py-1 bg-[#9CE0EE] border-2 border-[#111111] rounded-full text-[11px] font-bold">
            Active
          </span>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <NeoAvatar seed={user.email} size={46} />
          <div className="min-w-0">
            <p className="font-display font-bold text-sm truncate">{user.fullName}</p>
            <p className="text-xs font-bold text-[#52525B] truncate">{user.email}</p>
          </div>
        </div>

        {/* 3 Chunky Black-Bordered Countdown Boxes */}
        <div className="mt-5 flex items-center justify-center gap-2.5">
          <div className="flex flex-col items-center">
            <div className="w-[70px] h-[70px] bg-[#FAF6EE] border-[2.5px] border-[#111111] rounded-[14px] shadow-[3px_3px_0_#111111] flex items-center justify-center font-mono font-bold text-3xl">
              {String(cd.days).padStart(2, '0')}
            </div>
            <span className="mt-1.5 text-xs font-bold text-[#F26A6A]">Days</span>
          </div>
          <span className="font-mono font-bold text-2xl text-[#F26A6A] pb-5">:</span>
          <div className="flex flex-col items-center">
            <div className="w-[70px] h-[70px] bg-[#FAF6EE] border-[2.5px] border-[#111111] rounded-[14px] shadow-[3px_3px_0_#111111] flex items-center justify-center font-mono font-bold text-3xl">
              {String(cd.hours).padStart(2, '0')}
            </div>
            <span className="mt-1.5 text-xs font-bold text-[#F26A6A]">Hours</span>
          </div>
          <span className="font-mono font-bold text-2xl text-[#F26A6A] pb-5">:</span>
          <div className="flex flex-col items-center">
            <div className="w-[70px] h-[70px] bg-[#FAF6EE] border-[2.5px] border-[#111111] rounded-[14px] shadow-[3px_3px_0_#111111] flex items-center justify-center font-mono font-bold text-3xl">
              {String(cd.minutes).padStart(2, '0')}
            </div>
            <span className="mt-1.5 text-xs font-bold text-[#F26A6A]">Minutes</span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          disabled={resetting}
          className="mt-5 w-full py-3 bg-[#FFE14D] font-display font-bold text-sm neo-btn inline-flex items-center justify-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
          {resetting ? 'Resetting Clock...' : "I'm Active! Reset 7 Days"}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="neo-card-sm p-3 bg-[#FFF3B0] text-center">
          <p className="font-mono font-bold text-xl">{stats.totalReceived}</p>
          <p className="text-[11px] font-bold mt-0.5">Received</p>
        </div>
        <div className="neo-card-sm p-3 bg-[#E8E0FF] text-center">
          <p className="font-mono font-bold text-xl">{stats.activeOtpCount}</p>
          <p className="text-[11px] font-bold mt-0.5">Active OTPs</p>
        </div>
        <div className="neo-card-sm p-3 bg-[#9CE0EE] text-center">
          <p className="font-mono font-bold text-xl">{stats.trackersBlocked}</p>
          <p className="text-[11px] font-bold mt-0.5">Trackers Blocked</p>
        </div>
      </div>

      {/* Actions & Android App Download */}
      <div className="neo-card p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          className="w-full px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#FAF6EE] text-xs font-bold neo-btn-sm flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <QrCode className="w-4 h-4" /> Share @itsalok.in QR Code
          </span>
          <span>Open</span>
        </button>

        <button
          type="button"
          onClick={onTestNotification}
          className="w-full px-4 py-2.5 bg-[#FFFFFF] hover:bg-[#FAF6EE] text-xs font-bold neo-btn-sm flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <Bell className="w-4 h-4" /> Enable & Test Instant Alerts
          </span>
          <span>Test</span>
        </button>

        <a
          href="https://github.com/ikykalok/mail/releases/latest"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full px-4 py-2.5 bg-[#FFF3B0] hover:bg-[#FFE14D] text-xs font-bold neo-btn-sm flex items-center justify-between"
        >
          <span className="inline-flex items-center gap-2">
            <Download className="w-4 h-4" /> Download Native Android APK
          </span>
          <span>GitHub Release →</span>
        </a>

        <div className="pt-2 border-t-2 border-[#111111] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 py-2.5 bg-[#FAF6EE] text-xs font-bold neo-btn-sm inline-flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex-1 py-2.5 bg-[#FFE0E6] text-xs font-bold neo-btn-sm inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Account
            </button>
          ) : (
            <button
              type="button"
              onClick={onDeleteAccount}
              className="flex-1 py-2.5 bg-[#F26A6A] text-[#FFFFFF] text-xs font-bold neo-btn-sm inline-flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Confirm Wipe
            </button>
          )}
        </div>
      </div>

      {/* QR Code Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#111111]/45 flex items-center justify-center p-4"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="neo-card p-6 bg-[#FFFFFF] w-full max-w-[340px] text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-bold text-lg">Your My Mail QR</h3>
            <p className="text-xs font-bold text-[#52525B] mt-1">{user.email}</p>
            <div className="mt-4 inline-block p-3 bg-[#FFFDF7] border-[2.5px] border-[#111111] rounded-2xl">
              {qrDataUrl && <img src={qrDataUrl} alt={user.email} className="w-48 h-48" />}
            </div>
            <button
              type="button"
              onClick={() => setQrOpen(false)}
              className="mt-5 w-full py-2.5 bg-[#FFE14D] text-sm font-bold neo-btn"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
