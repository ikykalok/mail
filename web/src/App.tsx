import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  Menu,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  api,
  CalendarEventItem,
  EmailDetail,
  EmailSummary,
  getActiveAccountId,
  getSavedAccounts,
  MailFolder,
  openInboxEventStream,
  OtpEntry,
  removeSavedAccount,
  saveAccounts,
  SavedAccount,
  setActiveAccountId,
  StorageInfo,
  TaskItem,
  upsertSavedAccount,
} from './lib/api';
import {
  registerServiceWorker,
  requestBrowserNotifications,
  showIncomingEmailNotification,
} from './lib/notifications';
import { ToastBanner } from './components/WorkspaceUtils';
import { AuthScreen } from './components/AuthScreen';
import { AccountRail } from './components/AccountRail';
import { NavSection, SidebarNav } from './components/SidebarNav';
import { EmailListColumn } from './components/EmailListColumn';
import { EmailReaderPane } from './components/EmailReaderPane';
import { ComposeModal } from './components/ComposeModal';
import { AiFeaturesView } from './components/AiFeaturesView';
import { CalendarView } from './components/CalendarView';
import { TasksView } from './components/TasksView';
import {
  CreateFolderModal,
  QrModal,
  SettingsModal,
  SupportModal,
} from './components/WorkspaceModals';

export function App() {
  const [accounts, setAccounts] = useState<SavedAccount[]>(() => getSavedAccounts());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = getSavedAccounts();
    const stored = getActiveAccountId();
    return saved.find((a) => a.user.id === stored)?.user.id || saved[0]?.user.id || null;
  });

  const activeAccount = useMemo(
    () => accounts.find((a) => a.user.id === activeId) || accounts[0] || null,
    [accounts, activeId],
  );

  const [activeNav, setActiveNav] = useState<NavSection>('inbox');
  const [emails, setEmails] = useState<EmailSummary[]>([]);
  const [otps, setOtps] = useState<OtpEntry[]>([]);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [storage, setStorage] = useState<StorageInfo>({ usedBytes: 0, limitBytes: 52_428_800, plan: 'free' });

  const [unreadCount, setUnreadCount] = useState(0);
  const [otpCount, setOtpCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);

  const [filter, setFilter] = useState<'all' | 'unread' | 'otps' | 'others' | 'attachments'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest' | 'unread' | 'attachments'>('newest');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'inbox' | 'sent' | 'drafts' | 'otps' | 'attachments'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<EmailDetail | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeInit, setComposeInit] = useState<{
    draftId?: string;
    to?: string;
    cc?: string;
    subject?: string;
    bodyText?: string;
    inReplyTo?: string;
    threadId?: string;
  } | undefined>(undefined);

  const [addAccountModalOpen, setAddAccountModalOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const globalSearchRef = useRef<HTMLInputElement>(null);
  const inboxCacheRef = useRef<
    Record<string, { emails: EmailSummary[]; unreadCount: number; otpCount: number; totalCount: number }>
  >({});

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  }, []);

  // Handle Google OAuth callback redirect (?gmail_connected=1&code=... or ?gmail_error=...)
  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get('code');
    const connected = url.searchParams.get('gmail_connected');
    const gErr = url.searchParams.get('gmail_error');

    if (gErr) {
      url.searchParams.delete('gmail_error');
      window.history.replaceState({}, '', url.pathname + url.search);
      showToast(decodeURIComponent(gErr));
      return;
    }

    if (connected === '1' && code) {
      url.searchParams.delete('gmail_connected');
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.pathname + url.search);
      api
        .exchangeGmailCode(code)
        .then((res) => {
          const next = upsertSavedAccount(res.token, res.user, 0);
          setAccounts(next);
          setActiveId(res.user.id);
          setAddAccountModalOpen(false);
          setSelectedEmail(null);
          showToast(`Connected ${res.user.email}`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to connect Gmail');
        });
    }
  }, [showToast]);

  const copyText = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // ignore
      }
      showToast(label);
    },
    [showToast],
  );

  useEffect(() => {
    registerServiceWorker();
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        globalSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Silent automatic batch heartbeat across ALL saved accounts on this device
  useEffect(() => {
    if (accounts.length === 0) return;
    const tokens = accounts.map((a) => a.token);
    api.batchHeartbeat(tokens).catch(() => {});
    const timer = setInterval(() => {
      const latestTokens = getSavedAccounts().map((a) => a.token);
      if (latestTokens.length > 0) {
        api.batchHeartbeat(latestTokens).catch(() => {});
      }
    }, 240_000);
    return () => clearInterval(timer);
  }, [accounts.length]);

  const loadWorkspace = useCallback(async () => {
    if (!activeAccount) return;
    try {
      let folderParam = '';
      let filterParam: string = filter;

      if (activeNav === 'sent') folderParam = 'sent';
      else if (activeNav === 'drafts') folderParam = 'drafts';
      else if (activeNav.startsWith('folder:')) folderParam = activeNav.slice(7);
      else if (categoryFilter === 'sent') folderParam = 'sent';
      else if (categoryFilter === 'drafts') folderParam = 'drafts';
      else if (categoryFilter === 'otps') filterParam = 'otps';
      else if (categoryFilter === 'attachments') filterParam = 'attachments';
      else if (searchQuery.trim() && categoryFilter === 'all') filterParam = 'search_all';

      const cacheKey = `${activeAccount.user.id}:${folderParam || 'inbox'}:${filterParam}:${sort}:${searchQuery.trim()}`;
      const cached = inboxCacheRef.current[cacheKey];
      if (cached) {
        setEmails(cached.emails);
        setUnreadCount(cached.unreadCount);
        setOtpCount(cached.otpCount);
        setTotalCount(cached.totalCount);
      }

      const [meRes, inboxRes, otpRes, foldersRes, tasksRes, calRes, storageRes] = await Promise.all([
        api.me(),
        api.listEmails({
          folder: folderParam || undefined,
          filter: filterParam,
          q: searchQuery.trim() || undefined,
          sort,
        }),
        api.listOtps(),
        api.listFolders(),
        api.listTasks(),
        api.listEvents(),
        api.getStorage(),
      ]);

      inboxCacheRef.current[cacheKey] = {
        emails: inboxRes.emails,
        unreadCount: inboxRes.unreadCount,
        otpCount: inboxRes.otpCount,
        totalCount: inboxRes.totalCount,
      };

      setAccounts((prev) => {
        const updated = prev.map((a) =>
          a.user.id === meRes.user.id ? { ...a, user: meRes.user, unreadCount: meRes.stats.unreadCount } : a,
        );
        saveAccounts(updated);
        return updated;
      });
      setEmails(inboxRes.emails);
      setUnreadCount(inboxRes.unreadCount);
      setOtpCount(inboxRes.otpCount);
      setTotalCount(inboxRes.totalCount);
      setOtps(otpRes.otps);
      setFolders(foldersRes.folders);
      setTasks(tasksRes.tasks);
      setEvents(calRes.events);
      setStorage(storageRes);
    } catch (err) {
      if ((err as { status?: number }).status === 401 && activeAccount) {
        const next = removeSavedAccount(activeAccount.user.id);
        setAccounts(next);
        setActiveId(next[0]?.user.id || null);
      }
    }
  }, [activeAccount?.user.id, activeAccount?.token, activeNav, filter, sort, categoryFilter, searchQuery]);

  useEffect(() => {
    if (!activeAccount) return;
    loadWorkspace();
  }, [loadWorkspace]);

  // Realtime SSE stream for active account
  useEffect(() => {
    if (!activeAccount) return;
    const latestEpoch = emails[0]?.receivedAt || Math.floor(Date.now() / 1000) - 5;
    const close = openInboxEventStream(latestEpoch, (incoming) => {
      setEmails((prev) => (prev.some((e) => e.id === incoming.id) ? prev : [incoming, ...prev]));
      setUnreadCount((c) => c + 1);
      setTotalCount((c) => c + 1);
      if (incoming.otpCode) {
        api.listOtps().then((r) => setOtps(r.otps)).catch(() => {});
        setOtpCount((c) => c + 1);
      }
      showIncomingEmailNotification(incoming.fromName, incoming.subject, incoming.otpCode);
      showToast(
        incoming.otpCode
          ? `New OTP ${incoming.otpCode} from ${incoming.fromName}`
          : `New mail from ${incoming.fromName}`,
      );
    });
    return close;
  }, [activeAccount?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectAccount = (userId: string) => {
    setActiveAccountId(userId);
    setActiveId(userId);
    setSelectedEmail(null);
    setActiveNav('inbox');
    const acc = accounts.find((a) => a.user.id === userId);
    if (acc) showToast(`Switched to ${acc.user.email}`);
  };

  const handleOpenEmail = async (emailOrId: EmailSummary | string) => {
    const id = typeof emailOrId === 'string' ? emailOrId : emailOrId.id;
    try {
      const res = await api.getEmail(id);
      if (res.email.folder === 'drafts') {
        setComposeInit({
          draftId: res.email.id,
          to: res.email.toAddresses || '',
          cc: res.email.ccAddresses || '',
          subject: res.email.subject === '(Draft)' ? '' : res.email.subject,
          bodyText: res.email.textBody,
        });
        setComposeOpen(true);
        return;
      }
      setSelectedEmail(res.email);
      setEmails((prev) => prev.map((e) => (e.id === id ? { ...e, isRead: true } : e)));
    } catch {
      showToast('Could not load email');
    }
  };

  if (!activeAccount) {
    return (
      <AuthScreen
        onSuccess={(newToken, newUser) => {
          const next = upsertSavedAccount(newToken, newUser, 0);
          setAccounts(next);
          setActiveId(newUser.id);
          requestBrowserNotifications().catch(() => {});
        }}
      />
    );
  }

  const firstName = activeAccount.user.fullName.trim().split(/\s+/)[0] || activeAccount.user.username;
  const totalUnreadAllAccounts = accounts.reduce(
    (sum, a) => sum + (a.user.id === activeAccount.user.id ? unreadCount : a.unreadCount || 0),
    0,
  );

  const sectionLabel =
    activeNav === 'inbox'
      ? 'Inbox'
      : activeNav === 'sent'
        ? 'Sent'
        : activeNav === 'drafts'
          ? 'Drafts'
          : activeNav.startsWith('folder:')
            ? folders.find((f) => f.id === activeNav.slice(7))?.name || 'Folder'
            : 'Inbox';

  const selectedIndex = selectedEmail ? emails.findIndex((e) => e.id === selectedEmail.id) : -1;

  const isMailListMode =
    activeNav === 'inbox' ||
    activeNav === 'sent' ||
    activeNav === 'drafts' ||
    activeNav.startsWith('folder:');

  return (
    <div className="h-screen w-screen bg-[#F3F4F6] sm:p-2.5 flex overflow-hidden">
      <ToastBanner message={toast} />

      {/* Main Rounded Workspace Shell (Exact Match to Screenshot 2) */}
      <div className="flex-1 flex bg-[#FFFFFF] sm:rounded-2xl border border-[#EAECEF] shadow-[0_8px_32px_rgba(17,24,39,0.06)] overflow-hidden">
        {/* Zone 1 + Zone 2 (Desktop Persistent Left Rail + Sidebar) */}
        <div className="hidden lg:flex h-full">
          <AccountRail
            accounts={accounts}
            activeUserId={activeAccount.user.id}
            totalUnread={totalUnreadAllAccounts}
            onSelectAccount={handleSelectAccount}
            onAddAccount={() => setAddAccountModalOpen(true)}
            onLogoutCurrent={async () => {
              await api.logout(activeAccount.token).catch(() => {});
              const next = removeSavedAccount(activeAccount.user.id);
              setAccounts(next);
              setActiveId(next[0]?.user.id || null);
              setSelectedEmail(null);
            }}
          />
          <SidebarNav
            user={activeAccount.user}
            activeNav={activeNav}
            unreadCount={unreadCount}
            folders={folders}
            storage={storage}
            onSelectNav={(nav) => {
              setSelectedEmail(null);
              setActiveNav(nav);
            }}
            onCompose={() => {
              setComposeInit(undefined);
              setComposeOpen(true);
            }}
            onOpenCommandPalette={() => globalSearchRef.current?.focus()}
            onCreateFolder={() => setCreateFolderOpen(true)}
            onOpenSupport={() => setSupportOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onCopyEmail={() => copyText(activeAccount.user.email, `Copied ${activeAccount.user.email}`)}
            onShowQr={() => setQrOpen(true)}
            onAddAccount={() => setAddAccountModalOpen(true)}
          />
        </div>

        {/* Mobile / Tablet Slide-Over Drawer (2-Column Screenshot 4 Layout) */}
        {drawerOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden bg-[#111827]/35 flex"
            onClick={() => setDrawerOpen(false)}
          >
            <div className="flex h-full bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <AccountRail
                accounts={accounts}
                activeUserId={activeAccount.user.id}
                totalUnread={totalUnreadAllAccounts}
                onSelectAccount={(id) => {
                  handleSelectAccount(id);
                  setDrawerOpen(false);
                }}
                onAddAccount={() => {
                  setDrawerOpen(false);
                  setAddAccountModalOpen(true);
                }}
                onLogoutCurrent={async () => {
                  await api.logout(activeAccount.token).catch(() => {});
                  const next = removeSavedAccount(activeAccount.user.id);
                  setAccounts(next);
                  setActiveId(next[0]?.user.id || null);
                  setDrawerOpen(false);
                }}
              />
              <SidebarNav
                user={activeAccount.user}
                activeNav={activeNav}
                unreadCount={unreadCount}
                folders={folders}
                storage={storage}
                onSelectNav={(nav) => {
                  setSelectedEmail(null);
                  setActiveNav(nav);
                  setDrawerOpen(false);
                }}
                onCompose={() => {
                  setDrawerOpen(false);
                  setComposeInit(undefined);
                  setComposeOpen(true);
                }}
                onOpenCommandPalette={() => {
                  setDrawerOpen(false);
                  globalSearchRef.current?.focus();
                }}
                onCreateFolder={() => {
                  setDrawerOpen(false);
                  setCreateFolderOpen(true);
                }}
                onOpenSupport={() => {
                  setDrawerOpen(false);
                  setSupportOpen(true);
                }}
                onOpenSettings={() => {
                  setDrawerOpen(false);
                  setSettingsOpen(true);
                }}
                onCopyEmail={() => copyText(activeAccount.user.email, `Copied ${activeAccount.user.email}`)}
                onShowQr={() => {
                  setDrawerOpen(false);
                  setQrOpen(true);
                }}
                onAddAccount={() => {
                  setDrawerOpen(false);
                  setAddAccountModalOpen(true);
                }}
              />
            </div>
          </div>
        )}

        {/* Right Side: Global Top Bar + Zone 3 & Zone 4 Content */}
        <div className="flex-1 flex flex-col min-w-0 h-full">
          {/* Global Top Bar */}
          <header className="px-4 py-3 border-b border-[#EAECEF] bg-[#FFFFFF] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden p-2 rounded-xl border border-[#EAECEF] text-[#374151] hover:bg-[#F3F4F6]"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Search Anything + All Categories Dropdown */}
              <div className="flex-1 max-w-[640px] flex items-center h-10 px-3.5 rounded-xl border border-[#E2E5EB] bg-[#FFFFFF] focus-within:border-[#3B82F6] gap-2">
                <Search className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                <input
                  ref={globalSearchRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search anything..."
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} className="text-[#9CA3AF] hover:text-[#111827]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="hidden sm:flex items-center border-l border-[#EAECEF] pl-2.5">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as typeof categoryFilter)}
                    className="bg-transparent text-xs font-medium text-[#374151] outline-none cursor-pointer"
                  >
                    <option value="all">All Categories</option>
                    <option value="inbox">Inbox</option>
                    <option value="otps">OTPs Only</option>
                    <option value="attachments">With Attachments</option>
                    <option value="sent">Sent</option>
                    <option value="drafts">Drafts</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile Quick Compose */}
              <button
                type="button"
                onClick={() => {
                  setComposeInit(undefined);
                  setComposeOpen(true);
                }}
                className="lg:hidden px-3 h-9 compose-btn-glossy text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Compose
              </button>

              {/* Purple AI Sparkle Button */}
              <button
                type="button"
                onClick={() => {
                  if (selectedEmail) {
                    setAiPanelOpen((v) => !v);
                  } else {
                    setActiveNav('ai');
                  }
                }}
                title="AI Features & Smart Summary"
                className="w-9 h-9 rounded-xl ai-sparkle-btn text-white flex items-center justify-center transition-transform active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  title="Notifications"
                  className="relative w-9 h-9 rounded-xl border border-[#EAECEF] bg-white hover:bg-[#F3F4F6] text-[#374151] flex items-center justify-center"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EF4444]" />
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-11 z-40 w-72 bg-white border border-[#EAECEF] rounded-2xl shadow-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#111827]">Recent Alerts</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await requestBrowserNotifications();
                          showToast('Browser notifications enabled');
                        }}
                        className="text-[11px] font-semibold text-[#2563EB]"
                      >
                        Enable Push
                      </button>
                    </div>
                    <div className="max-h-52 overflow-y-auto divide-y divide-[#F3F4F6]">
                      {emails.slice(0, 4).map((em) => (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() => {
                            setBellOpen(false);
                            handleOpenEmail(em);
                          }}
                          className="w-full py-2 text-left hover:bg-[#F9FAFB] rounded-lg px-1"
                        >
                          <p className="text-xs font-semibold text-[#111827] truncate">{em.fromName}</p>
                          <p className="text-[11px] text-[#6B7280] truncate">{em.subject}</p>
                        </button>
                      ))}
                      {emails.length === 0 && (
                        <p className="py-3 text-xs text-[#9CA3AF] text-center">All caught up!</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Split Body */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {isMailListMode && (
              <>
                <div className={`${selectedEmail ? 'hidden lg:flex' : 'flex flex-1 lg:flex-initial'} h-full`}>
                  <EmailListColumn
                    firstName={firstName}
                    sectionLabel={sectionLabel}
                    emails={emails}
                    totalCount={totalCount}
                    unreadCount={unreadCount}
                    otpCount={otpCount}
                    selectedId={selectedEmail?.id || null}
                    filter={filter}
                    sort={sort}
                    onFilterChange={setFilter}
                    onSortChange={setSort}
                    onSelectEmail={handleOpenEmail}
                    onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                  />
                </div>

                <div className={`${selectedEmail ? 'flex' : 'hidden lg:flex'} flex-1 min-w-0 h-full`}>
                  <EmailReaderPane
                    email={selectedEmail}
                    currentIndex={Math.max(0, selectedIndex)}
                    totalCount={emails.length}
                    folders={folders}
                    aiPanelOpen={aiPanelOpen}
                    onCloseAiPanel={() => setAiPanelOpen(false)}
                    onBackMobile={() => setSelectedEmail(null)}
                    onPrev={() => {
                      if (selectedIndex > 0) handleOpenEmail(emails[selectedIndex - 1]);
                    }}
                    onNext={() => {
                      if (selectedIndex >= 0 && selectedIndex < emails.length - 1) {
                        handleOpenEmail(emails[selectedIndex + 1]);
                      }
                    }}
                    onDelete={async () => {
                      if (!selectedEmail) return;
                      const deletedId = selectedEmail.id;
                      setEmails((p) => p.filter((e) => e.id !== deletedId));
                      setSelectedEmail(null);
                      showToast('Email deleted');
                      await api.deleteEmail(deletedId).catch(() => loadWorkspace());
                    }}
                    onToggleStar={async () => {
                      if (!selectedEmail) return;
                      const next = !selectedEmail.isStarred;
                      const targetId = selectedEmail.id;
                      setSelectedEmail({ ...selectedEmail, isStarred: next });
                      setEmails((p) =>
                        p.map((e) => (e.id === targetId ? { ...e, isStarred: next } : e)),
                      );
                      await api.patchEmail(targetId, { isStarred: next }).catch(() => loadWorkspace());
                    }}
                    onToggleRead={async () => {
                      if (!selectedEmail) return;
                      const next = !selectedEmail.isRead;
                      const targetId = selectedEmail.id;
                      setSelectedEmail({ ...selectedEmail, isRead: next });
                      setEmails((p) =>
                        p.map((e) => (e.id === targetId ? { ...e, isRead: next } : e)),
                      );
                      await api.patchEmail(targetId, { isRead: next }).catch(() => loadWorkspace());
                    }}
                    onMoveToFolder={async (folderId) => {
                      if (!selectedEmail) return;
                      await api.moveEmail(selectedEmail.id, folderId);
                      showToast('Moved email');
                      setSelectedEmail(null);
                      loadWorkspace();
                    }}
                    onReply={(em, presetBody) => {
                      setComposeInit({
                        to: em.fromAddress,
                        subject: em.subject.startsWith('Re:') ? em.subject : `Re: ${em.subject}`,
                        bodyText: presetBody
                          ? `${presetBody}\n\n---\nOn ${new Date(em.receivedAt * 1000).toLocaleString()}, ${em.fromName} wrote:\n${em.textBody}`
                          : `\n\n---\nOn ${new Date(em.receivedAt * 1000).toLocaleString()}, ${em.fromName} wrote:\n${em.textBody}`,
                        inReplyTo: em.id,
                        threadId: em.threadId || em.id,
                      });
                      setComposeOpen(true);
                    }}
                    onForward={(em) => {
                      setComposeInit({
                        subject: em.subject.startsWith('Fwd:') ? em.subject : `Fwd: ${em.subject}`,
                        bodyText: `\n\n---------- Forwarded message ---------\nFrom: ${em.fromName} <${em.fromAddress}>\nSubject: ${em.subject}\n\n${em.textBody}`,
                      });
                      setComposeOpen(true);
                    }}
                    onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                    onAddToTasks={async (title, emailId) => {
                      const res = await api.createTask({ title, linkedEmailId: emailId, priority: 'high' });
                      setTasks((p) => [res.task, ...p]);
                      showToast('Added to Tasks & To-dos');
                    }}
                    onAddToCalendar={async (title, emailId) => {
                      const start = Math.floor(Date.now() / 1000) + 3600;
                      const res = await api.createEvent({
                        title,
                        startAt: start,
                        endAt: start + 3600,
                        linkedEmailId: emailId,
                      });
                      setEvents((p) => [...p, res.event]);
                      showToast('Added to Calendar');
                    }}
                  />
                </div>
              </>
            )}

            {activeNav === 'ai' && (
              <AiFeaturesView
                otps={otps}
                emails={emails}
                onCopyOtp={(code) => copyText(code, `Copied OTP ${code}`)}
                onOpenEmail={(emailId) => {
                  setActiveNav('inbox');
                  handleOpenEmail(emailId);
                }}
                onDeleteOtp={async (id) => {
                  await api.deleteOtp(id);
                  setOtps((p) => p.filter((o) => o.id !== id));
                  showToast('OTP removed');
                }}
              />
            )}

            {activeNav === 'calendar' && (
              <CalendarView
                events={events}
                onCreateEvent={async (payload) => {
                  const res = await api.createEvent(payload);
                  setEvents((p) => [...p, res.event]);
                  showToast('Event created');
                }}
                onDeleteEvent={async (id) => {
                  await api.deleteEvent(id);
                  setEvents((p) => p.filter((e) => e.id !== id));
                  showToast('Event removed');
                }}
              />
            )}

            {activeNav === 'tasks' && (
              <TasksView
                tasks={tasks}
                onCreateTask={async (payload) => {
                  const res = await api.createTask(payload);
                  setTasks((p) => [res.task, ...p]);
                  showToast('Task added');
                }}
                onToggleTask={async (t) => {
                  const res = await api.patchTask(t.id, { isCompleted: !t.isCompleted });
                  setTasks((p) => p.map((x) => (x.id === t.id ? res.task : x)));
                }}
                onDeleteTask={async (id) => {
                  await api.deleteTask(id);
                  setTasks((p) => p.filter((x) => x.id !== id));
                  showToast('Task deleted');
                }}
                onOpenEmail={(emailId) => {
                  setActiveNav('inbox');
                  handleOpenEmail(emailId);
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {composeOpen && (
        <ComposeModal
          accounts={accounts}
          activeAccount={activeAccount}
          initialData={composeInit}
          onClose={() => setComposeOpen(false)}
          onSent={(msg) => {
            showToast(msg);
            loadWorkspace();
          }}
          onDraftSaved={() => {
            showToast('Draft saved');
            loadWorkspace();
          }}
        />
      )}

      {addAccountModalOpen && (
        <AuthScreen
          isModal
          ownerToken={activeAccount.token}
          onClose={() => setAddAccountModalOpen(false)}
          onSuccess={(newToken, newUser) => {
            const next = upsertSavedAccount(newToken, newUser, 0);
            setAccounts(next);
            setActiveId(newUser.id);
            setAddAccountModalOpen(false);
            setSelectedEmail(null);
            showToast(`Added ${newUser.email}`);
          }}
        />
      )}

      {createFolderOpen && (
        <CreateFolderModal
          onClose={() => setCreateFolderOpen(false)}
          onCreate={async (name, icon) => {
            const res = await api.createFolder(name, icon);
            setFolders((p) => [...p, res.folder]);
            showToast(`Folder "${res.folder.name}" created`);
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          user={activeAccount.user}
          accounts={accounts}
          onClose={() => setSettingsOpen(false)}
          onSwitchAccount={handleSelectAccount}
          onAddAccount={() => setAddAccountModalOpen(true)}
          onTestNotification={async () => {
            const perm = await requestBrowserNotifications();
            const res = await api.testPush();
            if (perm === 'granted') {
              await showIncomingEmailNotification('My Mail Alert', 'Instant alerts are active!', res.sampleOtp);
              showToast('Test notification sent');
            } else {
              showToast('Browser notifications blocked');
            }
          }}
          onDeleteAccount={async () => {
            await api.deleteAccount();
            const next = removeSavedAccount(activeAccount.user.id);
            setAccounts(next);
            setActiveId(next[0]?.user.id || null);
            setSettingsOpen(false);
            setSelectedEmail(null);
            showToast('Account deleted & handle released');
          }}
        />
      )}

      {supportOpen && <SupportModal onClose={() => setSupportOpen(false)} />}
      {qrOpen && <QrModal email={activeAccount.user.email} onClose={() => setQrOpen(false)} />}
    </div>
  );
}
export default App;
