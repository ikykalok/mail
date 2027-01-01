export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'https://api.itsalok.in'
).replace(/\/+$/, '');

export interface UserProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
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

export interface EmailSummary {
  id: string;
  fromName: string;
  fromAddress: string;
  toAddress: string;
  subject: string;
  snippet: string;
  otpCode: string | null;
  verificationUrl: string | null;
  otpExpiresAt: number | null;
  trackersBlocked: number;
  hasExternalImages: boolean;
  isRead: boolean;
  isStarred: boolean;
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

const TOKEN_STORAGE_KEY = 'my_mail_token_v1';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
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
      body: JSON.stringify({ ...payload, deviceName: 'web-browser' }),
    });
  },

  login(payload: { identifier: string; password: string }) {
    return apiFetch<{ token: string; user: UserProfile; activityDays: string[] }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ ...payload, deviceName: 'web-browser' }),
    });
  },

  logout() {
    return apiFetch<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST' });
  },

  me() {
    return apiFetch<{ user: UserProfile; stats: UserStats; activityDays: string[] }>('/api/v1/auth/me');
  },

  heartbeat() {
    return apiFetch<{
      ok: boolean;
      user: UserProfile;
      expiresAt: number;
      remainingSeconds: number;
      activityDays: string[];
    }>('/api/v1/heartbeat', { method: 'POST' });
  },

  deleteAccount() {
    return apiFetch<{ ok: boolean; message: string }>('/api/v1/auth/account', { method: 'DELETE' });
  },

  listEmails(params: { filter?: string; q?: string; limit?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.filter) qs.set('filter', params.filter);
    if (params.q) qs.set('q', params.q);
    if (params.limit) qs.set('limit', String(params.limit));
    return apiFetch<{ emails: EmailSummary[]; unreadCount: number; lastActiveAt: number; serverTime: number }>(
      `/api/v1/emails?${qs.toString()}`,
    );
  },

  getEmail(id: string) {
    return apiFetch<{ email: EmailDetail }>(`/api/v1/emails/${encodeURIComponent(id)}`);
  },

  patchEmail(id: string, body: { isRead?: boolean; isStarred?: boolean }) {
    return apiFetch<{ email: EmailSummary }>(`/api/v1/emails/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },

  deleteEmail(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/emails/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listOtps() {
    return apiFetch<{ otps: OtpEntry[]; serverTime: number }>('/api/v1/otps');
  },

  deleteOtp(id: string) {
    return apiFetch<{ ok: boolean }>(`/api/v1/otps/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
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
        // ignore parse errors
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
