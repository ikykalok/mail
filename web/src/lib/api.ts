export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://api.itsalok.in'
).replace(/\/+$/, '');

export interface UserProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
  provider?: 'itsalok' | 'gmail';
  avatarUrl?: string | null;
  retentionPolicy?: 'permanent';
  createdAt: number;
  lastActiveAt: number;
  expiresAt: number;
  remainingSeconds: number;
  totalReceived: number;
  trackersBlocked: number;
}

export interface UserStats {
  unreadCount: number;
  activeOtpCount: number;
  totalReceived: number;
  trackersBlocked: number;
}

export interface AttachmentMeta {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
}

export interface EmailSummary {
  id: string;
  fromName: string;
  fromAddress: string;
  toAddress: string;
  toAddresses?: string;
  ccAddresses?: string | null;
  subject: string;
  snippet: string;
  otpCode: string | null;
  verificationUrl: string | null;
  otpExpiresAt: number | null;
  trackersBlocked: number;
  hasExternalImages: boolean;
  isRead: boolean;
  isStarred: boolean;
  folder: string;
  isImportant: boolean;
  aiSummary: string | null;
  hasAttachments: boolean;
  senderVerified: boolean;
  inReplyTo?: string | null;
  threadId?: string | null;
  attachments: AttachmentMeta[];
  receivedAt: number;
}

export interface EmailDetail extends EmailSummary {
  textBody: string;
  htmlBody: string | null;
}

export interface OtpEntry {
  id: string;
  emailId: string;
  code: string;
  verificationUrl: string | null;
  senderName: string;
  senderAddress: string;
  subject: string;
  createdAt: number;
  expiresAt: number;
  remainingSeconds: number;
}

export interface MailFolder {
  id: string;
  name: string;
  icon: string;
  sortOrder: number;
  count: number;
}

export interface TaskItem {
  id: string;
  title: string;
  notes: string | null;
  dueDate: string | null;
  isCompleted: boolean;
  priority: string;
  linkedEmailId: string | null;
  createdAt: number;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string | null;
  startAt: number;
  endAt: number;
  location: string | null;
  color: string;
  linkedEmailId: string | null;
  createdAt: number;
}

export interface AiAnalysis {
  isImportant: boolean;
  importanceReason: string;
  summaryBullets: string[];
  quickReplies: string[];
  suggestedTask: { title: string; priority: string } | null;
  suggestedEvent: { title: string } | null;
}

export interface StorageInfo {
  usedBytes: number;
  limitBytes: number;
  plan: string;
}

export interface SavedAccount {
  token: string;
  user: UserProfile;
  unreadCount?: number;
}

const ACCOUNTS_KEY = 'my_mail_accounts_v2';
const ACTIVE_ID_KEY = 'my_mail_active_account_id_v2';
const LEGACY_TOKEN_KEY = 'my_mail_token_v1';

export function getSavedAccounts(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedAccount[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveAccounts(accounts: SavedAccount[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getActiveAccountId(): string | null {
  return localStorage.getItem(ACTIVE_ID_KEY);
}

export function setActiveAccountId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(ACTIVE_ID_KEY, userId);
  } else {
    localStorage.removeItem(ACTIVE_ID_KEY);
  }
}

export function getStoredToken(): string | null {
  const accounts = getSavedAccounts();
  const activeId = getActiveAccountId();
  if (accounts.length > 0) {
    const found = accounts.find((a) => a.user.id === activeId) || accounts[0];
    return found.token;
  }
  return localStorage.getItem(LEGACY_TOKEN_KEY);
}

export function upsertSavedAccount(token: string, user: UserProfile, unreadCount = 0): SavedAccount[] {
  const current = getSavedAccounts().filter((a) => a.user.id !== user.id && a.user.email !== user.email);
  const next = [{ token, user, unreadCount }, ...current];
  saveAccounts(next);
  setActiveAccountId(user.id);
  localStorage.setItem(LEGACY_TOKEN_KEY, token);
  return next;
}

export function removeSavedAccount(userId: string): SavedAccount[] {
  const next = getSavedAccounts().filter((a) => a.user.id !== userId);
  saveAccounts(next);
  if (next.length > 0) {
    setActiveAccountId(next[0].user.id);
    localStorage.setItem(LEGACY_TOKEN_KEY, next[0].token);
  } else {
    setActiveAccountId(null);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  }
  return next;
}

async function apiFetch<T>(path: string, init: RequestInit = {}, overrideToken?: string): Promise<T> {
  const token = overrideToken ?? getStoredToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { error?: string }).error || `Request failed (${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = (data as { code?: string }).code;
    throw err;
  }
  return data as T;
}

export const api = {
  checkUsername(username: string) {
    return apiFetch<{ available: boolean; username: string; email: string; reason?: string }>(
      `/api/v1/auth/check-username?username=${encodeURIComponent(username)}`,
    );
  },

  signup(payload: { fullName: string; username: string; password: string }) {
    return apiFetch<{ token: string; user: UserProfile; activityDays: string[] }>('/api/v1/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ ...payload, deviceName: 'web-workspace' }),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return apiFetch<{ token: string; user: UserProfile; activityDays: string[] }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ ...payload, deviceName: 'web-workspace' }),
    });
  },

  logout(token?: string) {
    return apiFetch<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' }, token);
  },

  me(token?: string) {
    return apiFetch<{ user: UserProfile; stats: UserStats; activityDays: string[] }>('/api/v1/auth/me', {}, token);
  },

  batchHeartbeat(tokens: string[]) {
    return apiFetch<{ ok: boolean; refreshedCount: number; expiredEmails: string[] }>(
      '/api/v1/auth/batch-heartbeat',
      {
        method: 'POST',
        body: JSON.stringify({ tokens }),
      },
    );
  },

  deleteAccount() {
    return apiFetch<{ ok: boolean; message: string }>('/api/v1/auth/account', { method: 'DELETE' });
  },

  listEmails(params: { filter?: string; folder?: string; q?: string; sort?: string; limit?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.filter) qs.set('filter', params.filter);
    if (params.folder) qs.set('folder', params.folder);
    if (params.q) qs.set('q', params.q);
    if (params.sort) qs.set('sort', params.sort);
    if (params.limit) qs.set('limit', String(params.limit));
    return apiFetch<{
      emails: EmailSummary[];
      unreadCount: number;
      otpCount: number;
      totalCount: number;
      lastActiveAt: number;
      serverTime: number;
    }>(`/api/v1/emails?${qs.toString()}`);
  },

  getEmail(id: string) {
    return apiFetch<{ email: EmailDetail }>(`/api/v1/emails/${encodeURIComponent(id)}`);
  },

  patchEmail(id: string, body: { isRead?: boolean; isStarred?: boolean; isImportant?: boolean; folder?: string }) {
    return apiFetch<{ email: EmailSummary }>(`/api/v1/emails/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  moveEmail(id: string, folder: string) {
    return apiFetch<{ ok: boolean; id: string; folder: string }>(
      `/api/v1/emails/${encodeURIComponent(id)}/move`,
      {
        method: 'PATCH',
        body: JSON.stringify({ folder }),
      },
    );
  },

  deleteEmail(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/emails/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  sendEmail(
    payload: {
      to: string[];
      cc?: string[];
      bcc?: string[];
      subject: string;
      bodyText: string;
      bodyHtml?: string;
      inReplyTo?: string;
      threadId?: string;
      draftId?: string;
      attachments?: Array<{ filename: string; contentType: string; contentBase64: string }>;
    },
    overrideToken?: string,
    provider: 'itsalok' | 'gmail' = 'itsalok',
  ) {
    const endpoint = provider === 'gmail' ? '/api/v1/gmail/send' : '/api/v1/emails/send';
    return apiFetch<{
      ok: boolean;
      id: string;
      deliveryStatus: string;
      sentVia?: string;
      internalDelivered: number;
      missingInternal: string[];
      notice?: string;
    }>(
      endpoint,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      overrideToken,
    );
  },

  startGmailOAuth(ownerToken?: string | null) {
    const url = new URL(`${API_BASE_URL}/api/v1/gmail/oauth/start`);
    url.searchParams.set('platform', 'web');
    if (ownerToken) url.searchParams.set('ownerToken', ownerToken);
    window.location.href = url.toString();
  },

  exchangeGmailCode(code: string) {
    return apiFetch<{ token: string; user: UserProfile; activityDays: string[] }>(
      '/api/v1/gmail/oauth/exchange',
      {
        method: 'POST',
        body: JSON.stringify({ code }),
      },
    );
  },

  saveDraft(payload: { to?: string[]; cc?: string[]; subject?: string; bodyText?: string }) {
    return apiFetch<{ ok: boolean; id: string }>('/api/v1/drafts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDraft(id: string, payload: { to?: string[]; cc?: string[]; subject?: string; bodyText?: string }) {
    return apiFetch<{ ok: boolean; id: string }>(`/api/v1/drafts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getAttachmentDownloadUrl(id: string): string {
    const token = getStoredToken() || '';
    return `${API_BASE_URL}/api/v1/attachments/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;
  },

  listOtps() {
    return apiFetch<{ otps: OtpEntry[]; serverTime: number }>('/api/v1/otps');
  },

  deleteOtp(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/otps/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  analyzeAi(payload: { emailId?: string; subject?: string; textBody?: string }) {
    return apiFetch<AiAnalysis>('/api/v1/ai/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listFolders() {
    return apiFetch<{ folders: MailFolder[] }>('/api/v1/folders');
  },

  createFolder(name: string, icon = 'folder') {
    return apiFetch<{ folder: MailFolder }>('/api/v1/folders', {
      method: 'POST',
      body: JSON.stringify({ name, icon }),
    });
  },

  deleteFolder(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/folders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listTasks() {
    return apiFetch<{ tasks: TaskItem[] }>('/api/v1/tasks');
  },

  createTask(payload: { title: string; notes?: string; dueDate?: string; priority?: string; linkedEmailId?: string }) {
    return apiFetch<{ task: TaskItem }>('/api/v1/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  patchTask(id: string, body: { isCompleted?: boolean; title?: string; priority?: string }) {
    return apiFetch<{ task: TaskItem }>(`/api/v1/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteTask(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listEvents() {
    return apiFetch<{ events: CalendarEventItem[] }>('/api/v1/calendar');
  },

  createEvent(payload: {
    title: string;
    description?: string;
    startAt: number;
    endAt: number;
    location?: string;
    color?: string;
    linkedEmailId?: string;
  }) {
    return apiFetch<{ event: CalendarEventItem }>('/api/v1/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteEvent(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/calendar/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getStorage() {
    return apiFetch<StorageInfo>('/api/v1/storage');
  },

  testPush() {
    return apiFetch<{ ok: boolean; sampleOtp: string }>('/api/v1/push/test', {
      method: 'POST',
    });
  },

  registerWebPush(endpoint: string, subscription: unknown) {
    return apiFetch<{ ok: boolean }>('/api/v1/push/register', {
      method: 'POST',
      body: JSON.stringify({ platform: 'web', token: endpoint, subscription }),
    });
  },
};

export function openInboxEventStream(
  sinceEpoch: number,
  onNewEmail: (email: EmailSummary) => void,
): () => void {
  const token = getStoredToken();
  if (!token) return () => {};

  let closed = false;
  let source: EventSource | null = null;
  let lastSeen = sinceEpoch;

  const connect = () => {
    if (closed) return;
    const url = `${API_BASE_URL}/api/v1/emails/stream?token=${encodeURIComponent(token)}&since=${lastSeen}`;
    source = new EventSource(url);

    source.addEventListener('new_email', (evt) => {
      try {
        const email = JSON.parse((evt as MessageEvent).data) as EmailSummary;
        if (email.receivedAt > lastSeen) {
          lastSeen = email.receivedAt;
        }
        onNewEmail(email);
      } catch {
        // ignore
      }
    });

    source.onerror = () => {
      source?.close();
      if (!closed) {
        setTimeout(connect, 2000);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    source?.close();
  };
}
