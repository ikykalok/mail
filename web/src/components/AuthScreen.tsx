import React, { useEffect, useState } from 'react';
import { Check, Dices, Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { api, UserProfile } from '../lib/api';

const ADJECTIVES = ['alex', 'nova', 'mint', 'pixel', 'sky', 'crisp', 'lucky', 'calm', 'clear'];
const NOUNS = ['mail', 'dev', 'cloud', 'desk', 'work', 'hq', 'box', 'note', 'hub'];

function generateRandomHandle(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${a}.${n}${num}`;
}

export function AuthScreen({
  isModal = false,
  ownerToken,
  onClose,
  onSuccess,
}: {
  isModal?: boolean;
  ownerToken?: string | null;
  onClose?: () => void;
  onSuccess: (token: string, user: UserProfile) => void;
}) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [availability, setAvailability] = useState<{
    available: boolean;
    reason?: string;
    checkedFor: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== 'signup') return;
    const clean = username.trim().toLowerCase().split('@')[0];
    if (clean.length < 3) {
      setAvailability(null);
      return;
    }
    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkUsername(clean);
        if (!cancelled) {
          setAvailability({ available: res.available, reason: res.reason, checkedFor: res.username });
        }
      } catch {
        if (!cancelled) setAvailability(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await api.signup({ fullName, username, password });
        onSuccess(res.token, res.user);
      } else {
        const res = await api.login({ identifier, password });
        onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const card = (
    <div className="w-full max-w-[430px] bg-white border border-[#EAECEF] rounded-2xl shadow-[0_16px_48px_rgba(17,24,39,0.08)] p-6 sm:p-7">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <img
            src="/app-icon.png"
            alt="My Mail"
            className="w-9 h-9 object-contain"
          />
          <div>
            <p className="font-display font-bold text-base text-[#111827] leading-tight">My Mail</p>
            <p className="text-[11px] text-[#6B7280]">Free @itsalok.in Workspace</p>
          </div>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <h1 className="font-display font-bold text-xl text-[#111827]">
        {mode === 'signup' ? 'Create an @itsalok.in email' : 'Sign in to an existing account'}
      </h1>
      <p className="mt-1 text-xs text-[#6B7280]">
        {mode === 'signup'
          ? 'Permanent free workspace — combine unlimited @itsalok.in and Gmail accounts.'
          : 'Attach another permanent @itsalok.in or Gmail account to your rail.'}
      </p>

      <button
        type="button"
        onClick={() => api.startGmailOAuth(ownerToken)}
        className="mt-4 w-full h-10 rounded-xl border border-[#E2E5EB] bg-white hover:bg-[#F9FAFB] text-xs font-semibold text-[#111827] flex items-center justify-center gap-2.5 shadow-xs transition-colors"
      >
        <span className="w-4 h-4 rounded-full bg-[#EA4335] text-white text-[10px] font-bold flex items-center justify-center">
          G
        </span>
        <span>Continue with Google (Connect Gmail)</span>
      </button>

      <div className="mt-4 flex items-center gap-2 text-[11px] text-[#9CA3AF]">
        <span className="flex-1 h-px bg-[#EAECEF]" />
        <span>or use custom @itsalok.in</span>
        <span className="flex-1 h-px bg-[#EAECEF]" />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        {mode === 'signup' ? (
          <>
            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">Full Name</label>
              <div className="flex items-center gap-2.5 px-3.5 h-10 bg-white border border-[#E2E5EB] rounded-xl focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#DBEAFE]">
                <User className="w-4 h-4 text-[#9CA3AF]" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Sharma"
                  className="w-full bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-[#374151]">Username</label>
                <button
                  type="button"
                  onClick={() => setUsername(generateRandomHandle())}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <Dices className="w-3.5 h-3.5" /> Random
                </button>
              </div>
              <div className="flex items-center gap-2 pl-3.5 pr-1.5 h-10 bg-white border border-[#E2E5EB] rounded-xl focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#DBEAFE]">
                <Mail className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                  placeholder="yourname"
                  className="w-full bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
                />
                <span className="shrink-0 px-2.5 py-1 bg-[#F3F4F6] text-[#374151] rounded-lg text-xs font-semibold">
                  @itsalok.in
                </span>
              </div>
              {checkingUsername && <p className="mt-1 text-[11px] text-[#9CA3AF]">Checking availability...</p>}
              {!checkingUsername && availability && (
                <p
                  className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                    availability.available ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FFE4E6] text-[#BE123C]'
                  }`}
                >
                  {availability.available ? (
                    <>
                      <Check className="w-3 h-3" /> {availability.checkedFor}@itsalok.in is available
                    </>
                  ) : (
                    <>
                      <X className="w-3 h-3" /> {availability.reason || 'Already taken'}
                    </>
                  )}
                </p>
              )}
            </div>
          </>
        ) : (
          <div>
            <label className="block text-xs font-semibold text-[#374151] mb-1">Username or Email</label>
            <div className="flex items-center gap-2.5 px-3.5 h-10 bg-white border border-[#E2E5EB] rounded-xl focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#DBEAFE]">
              <Mail className="w-4 h-4 text-[#9CA3AF]" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="yourname@itsalok.in"
                className="w-full bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#374151] mb-1">Password</label>
          <div className="flex items-center gap-2.5 px-3.5 h-10 bg-white border border-[#E2E5EB] rounded-xl focus-within:border-[#3B82F6] focus-within:ring-2 focus-within:ring-[#DBEAFE]">
            <Lock className="w-4 h-4 text-[#9CA3AF]" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full bg-transparent text-sm text-[#111827] outline-none placeholder:text-[#9CA3AF]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="text-[#9CA3AF] hover:text-[#111827]"
              aria-label="Toggle password"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="px-3 py-2 bg-[#FFE4E6] text-[#BE123C] text-xs font-medium rounded-xl">{error}</div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-11 compose-btn-glossy text-white text-sm font-semibold disabled:opacity-60"
        >
          {submitting
            ? mode === 'signup'
              ? 'Creating mailbox...'
              : 'Signing in...'
            : mode === 'signup'
              ? 'Create @itsalok.in Mailbox'
              : 'Sign in to Mailbox'}
        </button>
      </form>

      <div className="mt-4 text-center text-xs text-[#6B7280]">
        {mode === 'signup' ? (
          <>
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('login');
              }}
              className="text-[#2563EB] font-semibold hover:underline"
            >
              Sign in
            </button>
          </>
        ) : (
          <>
            Need a new address?{' '}
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode('signup');
              }}
              className="text-[#2563EB] font-semibold hover:underline"
            >
              Create @itsalok.in
            </button>
          </>
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 bg-[#111827]/35 backdrop-blur-[2px] flex items-center justify-center p-4"
        onClick={onClose}
      >
        <div onClick={(e) => e.stopPropagation()}>{card}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F3F4F6] flex items-center justify-center p-4">{card}</div>
  );
}
