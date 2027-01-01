import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Copy, Inbox, KeyRound, Plus } from 'lucide-react';
import {
  api,
  EmailDetail,
  EmailSummary,
  getStoredToken,
  openInboxEventStream,
  OtpEntry,
  setStoredToken,
  UserProfile,
  UserStats,
} from './lib/api';
import {
  registerServiceWorker,
  requestBrowserNotifications,
  showIncomingEmailNotification,
} from './lib/notifications';
import { NeoAvatar, NeoToast } from './components/neo/NeoPrimitives';
import { OnboardingScreen } from './components/OnboardingScreen';
import { AuthScreen } from './components/AuthScreen';
import { InboxTab } from './components/InboxTab';
import { OtpVaultTab } from './components/OtpVaultTab';
import { StatusTab } from './components/StatusTab';
import { EmailViewer } from './components/EmailViewer';

const ONBOARDING_SEEN_KEY = 'my_mail_onboarding_seen_v1';

export function App() {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !getStoredToken() && localStorage.getItem(ONBOARDING_SEEN_KEY) !== '1',
  );

  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats>({
    unreadCount: 0,
    activeOtpCount: 0,
    totalReceived: 0,
    trackersBlocked: 0,
  });
  const [activityDays, setActivityDays] = useState<string[]>([]);

  const [tab, setTab] = useState<'inbox' | 'otps' | 'status'>('inbox');
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [otps, setOtps] = useState<OtpEntry[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<EmailDetail | null>(null);

  const [filter, setFilter] = useState<'all' | 'unread' | 'otps' | 'starred'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  const copyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(label);
      } catch {
        showToast(label);
      }
    },
    [showToast],
  );

  const loadWorkspace = useCallback(async () => {
    if (!token) return;
    setLoadingInbox(true);
    try {
      const [meRes, inboxRes, otpRes] = await Promise.all([
        api.me(),
        api.listEmails({ filter, q: searchQuery }),
        api.listOtps(),
      ]);
      setUser(meRes.user);
      setStats(meRes.stats);
      setActivityDays(meRes.activityDays);
      setEmails(inboxRes.emails);
      setOtps(otpRes.otps);
    } catch (err) {
      if ((err as { status?: number }).status === 401) {
        setStoredToken(null);
        setToken(null);
        setUser(null);
      }
    } finally {
      setLoadingInbox(false);
    }
  }, [token, filter, searchQuery]);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  useEffect(() => {
    if (!token) return;
    loadWorkspace();
  }, [token, loadWorkspace]);

  // Realtime SSE stream
  useEffect(() => {
    if (!token || !user) return;
    const latestEpoch = emails[0]?.receivedAt || Math.floor(Date.now() / 1000) - 5;
    const close = openInboxEventStream(latestEpoch, (incoming) => {
      setEmails((prev) => {
        if (prev.some((e) => e.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
      if (incoming.otpCode) {
        api.listOtps().then((res) => setOtps(res.otps)).catch(() => {});
      }
      setStats((s) => ({
        ...s,
        unreadCount: s.unreadCount + 1,
        totalReceived: s.totalReceived + 1,
        trackersBlocked: s.trackersBlocked + incoming.trackersBlocked,
      }));
      showIncomingEmailNotification(incoming.fromName, incoming.subject, incoming.otpCode);
      showToast(incoming.otpCode ? `New OTP ${incoming.otpCode} from ${incoming.fromName}` : `New mail from ${incoming.fromName}`);
    });
    return close;
  }, [token, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const finishOnboarding = () => {
    localStorage.setItem(ONBOARDING_SEEN_KEY, '1');
    setShowOnboarding(false);
  };

  if (!token) {
    if (showOnboarding) {
      return <OnboardingScreen onGetStarted={finishOnboarding} onSkip={finishOnboarding} />;
    }
    return (
      <AuthScreen
        onBackToOnboarding={() => setShowOnboarding(true)}
        onSuccess={(newToken, newUser, days) => {
          setStoredToken(newToken);
          setToken(newToken);
          setUser(newUser);
          setActivityDays(days);
          requestBrowserNotifications().catch(() => {});
        }}
      />
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FFFDF7] flex items-center justify-center">
        <div className="neo-card px-6 py-4 bg-[#FFE14D] font-display font-bold text-base">
          Loading your @itsalok.in inbox...
        </div>
      </div>
    );
  }

  const remainingDays = Math.max(0, Math.ceil((user.expiresAt - Math.floor(Date.now() / 1000)) / 86400));

  const openEmail = async (id: string) => {
    try {
      const res = await api.getEmail(id);
      setSelectedEmail(res.email);
      setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, isRead: true } : e)));
    } catch {
      showToast('Could not load email');
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF7] flex justify-center pb-28">
      <NeoToast message={toast} />

      <div className="w-full max-w-[480px] px-4 pt-5">
        {/* Persistent Top User Bar (Image 1 Header) */}
        <header className="flex items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <NeoAvatar seed={user.email} size={46} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base leading-tight truncate">{user.fullName}</p>
              <button
                type="button"
                onClick={() => copyText(user.email, `Copied ${user.email}`)}
                className="text-xs font-bold text-[#52525B] hover:text-[#111111] truncate text-left"
              >
                {user.email}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 bg-[#9CE0EE] border-2 border-[#111111] rounded-full text-xs font-bold shadow-[2px_2px_0_#111111]">
              ★ {remainingDays}d left
            </span>
            <button
              type="button"
              onClick={() => copyText(user.email, `Copied ${user.email}`)}
              aria-label="Copy email address"
              className="w-9 h-9 rounded-full bg-[#FFE14D] border-2 border-[#111111] shadow-[2px_2px_0_#111111] flex items-center justify-center"
            >
              <Copy className="w-4 h-4 stroke-[2.4]" />
            </button>
          </div>
        </header>

        {/* Main Content */}
        {selectedEmail ? (
          <EmailViewer
            email={selectedEmail}
            onBack={() => setSelectedEmail(null)}
            onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
            onToggleStar={async () => {
              const next = !selectedEmail.isStarred;
              await api.patchEmail(selectedEmail.id, { isStarred: next });
              setSelectedEmail({ ...selectedEmail, isStarred: next });
              setEmails((prev) =>
                prev.map((e) => (e.id === selectedEmail.id ? { ...e, isStarred: next } : e)),
              );
            }}
            onDelete={async () => {
              await api.deleteEmail(selectedEmail.id);
              setEmails((prev) => prev.filter((e) => e.id !== selectedEmail.id));
              setSelectedEmail(null);
              showToast('Email deleted');
            }}
          />
        ) : (
          <>
            {tab === 'inbox' && (
              <InboxTab
                emails={emails}
                loading={loadingInbox}
                filter={filter}
                searchQuery={searchQuery}
                onFilterChange={setFilter}
                onSearchChange={setSearchQuery}
                onRefresh={loadWorkspace}
                onOpenEmail={openEmail}
                onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                onToggleStar={async (email) => {
                  const next = !email.isStarred;
                  await api.patchEmail(email.id, { isStarred: next });
                  setEmails((prev) =>
                    prev.map((e) => (e.id === email.id ? { ...e, isStarred: next } : e)),
                  );
                }}
                onToggleRead={async (email) => {
                  const next = !email.isRead;
                  await api.patchEmail(email.id, { isRead: next });
                  setEmails((prev) =>
                    prev.map((e) => (e.id === email.id ? { ...e, isRead: next } : e)),
                  );
                }}
                onDeleteEmail={async (id) => {
                  await api.deleteEmail(id);
                  setEmails((prev) => prev.filter((e) => e.id !== id));
                  showToast('Email deleted');
                }}
              />
            )}

            {tab === 'otps' && (
              <OtpVaultTab
                otps={otps}
                onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                onOpenEmail={openEmail}
                onDeleteOtp={async (id) => {
                  await api.deleteOtp(id);
                  setOtps((prev) => prev.filter((o) => o.id !== id));
                  showToast('OTP removed');
                }}
              />
            )}

            {tab === 'status' && (
              <StatusTab
                user={user}
                stats={stats}
                activityDays={activityDays}
                onHeartbeat={async () => {
                  const res = await api.heartbeat();
                  setUser(res.user);
                  setActivityDays(res.activityDays);
                  showToast('7-Day Activity Timer Reset!');
                }}
                onTestNotification={async () => {
                  const perm = await requestBrowserNotifications();
                  const res = await api.testPush();
                  if (perm === 'granted') {
                    await showIncomingEmailNotification('My Mail Test Alert', 'Instant alerts are active!', res.sampleOtp);
                    showToast('Test notification sent!');
                  } else {
                    showToast('Browser notifications blocked by permission');
                  }
                }}
                onDeleteAccount={async () => {
                  await api.deleteAccount();
                  setStoredToken(null);
                  setToken(null);
                  setUser(null);
                  showToast('Account deleted and @itsalok.in handle released');
                }}
                onLogout={async () => {
                  await api.logout().catch(() => {});
                  setStoredToken(null);
                  setToken(null);
                  setUser(null);
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Floating Circular Yellow + Action Button (Image 1) */}
      {!selectedEmail && (
        <button
          type="button"
          onClick={() => copyText(user.email, `Copied ${user.email}`)}
          aria-label="Quick copy email"
          className="fixed bottom-24 right-5 md:right-[calc(50%-220px)] z-30 w-14 h-14 rounded-full bg-[#FFE14D] border-[2.5px] border-[#111111] shadow-[4px_4px_0_#111111] flex items-center justify-center active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#111111] transition-all"
        >
          <Plus className="w-7 h-7 stroke-[2.6]" />
        </button>
      )}

      {/* Floating Bottom Pill Navigation Bar (Image 1) */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-32px)] max-w-[448px] neo-nav px-3 py-2 flex items-center justify-around">
        {[
          { id: 'inbox' as const, label: 'Inbox', icon: Inbox },
          { id: 'otps' as const, label: 'OTPs', icon: KeyRound },
          { id: 'status' as const, label: 'Status', icon: Activity },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedEmail(null);
                setTab(item.id);
              }}
              className={`relative px-4 py-2 rounded-full inline-flex items-center gap-1.5 text-sm font-bold transition-colors ${
                active ? 'bg-[#FFE14D] border-2 border-[#111111]' : 'text-[#111111] hover:bg-[#FAF6EE]'
              }`}
            >
              <Icon className="w-4 h-4 stroke-[2.3]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
export default App;
