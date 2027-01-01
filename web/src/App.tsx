import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Copy, Inbox, KeyRound } from 'lucide-react';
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
import { PaperToast, PastelAvatar } from './components/PaperPrimitives';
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
      showToast(
        incoming.otpCode
          ? `New OTP ${incoming.otpCode} from ${incoming.fromName}`
          : `New mail from ${incoming.fromName}`,
      );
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
      <div className="min-h-screen bg-[#FFFFFF] flex items-center justify-center">
        <div className="paper-card px-6 py-4 text-sm font-semibold text-[#18181B]">
          Loading your @itsalok.in inbox...
        </div>
      </div>
    );
  }

  const remainingDays = Math.max(
    1,
    Math.ceil((user.expiresAt - Math.floor(Date.now() / 1000)) / 86400),
  );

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
    <div className="min-h-screen bg-[#FFFFFF] paper-glow-top flex justify-center pb-28">
      <PaperToast message={toast} />

      <div className="w-full max-w-[980px] px-4 sm:px-6 pt-5">
        {/* Consistent Minimal Stationery Top Header Bar */}
        <header className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <PastelAvatar name={user.fullName} seed={user.email} size={44} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base text-[#18181B] leading-tight truncate">
                {user.fullName}
              </p>
              <button
                type="button"
                onClick={() => copyText(user.email, 'Copied to clipboard')}
                className="text-xs font-medium text-[#6E6E77] hover:text-[#18181B] truncate text-left"
              >
                {user.email}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1.5 bg-[#E8F8EF] text-[#14532D] rounded-full text-xs font-semibold">
              {remainingDays}d active
            </span>
            <button
              type="button"
              onClick={() => copyText(user.email, 'Copied to clipboard')}
              aria-label="Copy email address"
              className="w-9 h-9 paper-btn-secondary flex items-center justify-center"
            >
              <Copy className="w-4 h-4 text-[#18181B]" />
            </button>
          </div>
        </header>

        {/* Responsive Desktop Split for Inbox / Mobile Single View */}
        {tab === 'inbox' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className={`${selectedEmail ? 'hidden md:block md:col-span-5' : 'col-span-12 md:col-span-6 lg:col-span-5'}`}>
              <InboxTab
                emails={emails}
                userEmail={user.email}
                selectedId={selectedEmail?.id || null}
                loading={loadingInbox}
                filter={filter}
                searchQuery={searchQuery}
                onFilterChange={setFilter}
                onSearchChange={setSearchQuery}
                onRefresh={loadWorkspace}
                onOpenEmail={openEmail}
                onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                onCopyAddress={() => copyText(user.email, 'Copied to clipboard')}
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
                  if (selectedEmail?.id === id) setSelectedEmail(null);
                  showToast('Email deleted');
                }}
              />
            </div>

            <div className={`${selectedEmail ? 'col-span-12 md:col-span-7' : 'hidden md:block md:col-span-6 lg:col-span-7'}`}>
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
                <div className="paper-card-soft p-12 text-center paper-glow">
                  <div className="inline-block px-5 py-3 bg-[#F7F4F0] -rotate-2 rounded-md mb-3">
                    <p className="font-hand font-semibold text-2xl text-[#18181B]">
                      Select an email to read
                    </p>
                  </div>
                  <p className="text-xs text-[#6E6E77]">
                    Tracking pixels are stripped automatically before rendering.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'otps' && (
          <OtpVaultTab
            otps={otps}
            onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
            onOpenEmail={async (emailId) => {
              setTab('inbox');
              await openEmail(emailId);
            }}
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
              showToast('7-Day timer reset');
            }}
            onTestNotification={async () => {
              const perm = await requestBrowserNotifications();
              const res = await api.testPush();
              if (perm === 'granted') {
                await showIncomingEmailNotification(
                  'My Mail Test Alert',
                  'Instant alerts are active!',
                  res.sampleOtp,
                );
                showToast('Test notification sent');
              } else {
                showToast('Browser notifications blocked');
              }
            }}
            onDeleteAccount={async () => {
              await api.deleteAccount();
              setStoredToken(null);
              setToken(null);
              setUser(null);
              showToast('Account wiped and handle released');
            }}
            onLogout={async () => {
              await api.logout().catch(() => {});
              setStoredToken(null);
              setToken(null);
              setUser(null);
            }}
          />
        )}
      </div>

      {/* Floating Minimal Bottom Pill Navigation Bar */}
      <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-32px)] max-w-[380px] paper-nav px-2.5 py-2 flex items-center justify-around">
        {[
          { id: 'inbox' as const, label: 'Inbox', icon: Inbox },
          { id: 'otps' as const, label: 'OTPs', icon: KeyRound },
          { id: 'status' as const, label: 'Status', icon: BarChart3 },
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
              className={`px-4 py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#ECE6FF] text-[#18181B]'
                  : 'text-[#8E8E96] hover:text-[#18181B]'
              }`}
            >
              <Icon className="w-4 h-4 stroke-[1.8]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
export default App;
