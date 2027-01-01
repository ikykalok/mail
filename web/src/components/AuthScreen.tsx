import React, { useEffect, useMemo, useState } from 'react';
import { Check, Dices, Eye, EyeOff, Info, Lock, Mail, User, X } from 'lucide-react';
import { api, UserProfile } from '../lib/api';

interface AuthScreenProps {
  onSuccess: (token: string, user: UserProfile, activityDays: string[]) => void;
  onBackToOnboarding: () => void;
}

const ADJECTIVES = ['swift', 'sunny', 'mint', 'pixel', 'nova', 'crisp', 'lucky', 'bold', 'clear'];
const NOUNS = ['fox', 'spark', 'cloud', 'owl', 'wave', 'pine', 'star', 'leaf', 'kite'];

function generateRandomHandle(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${a}.${n}${num}`;
}

export function AuthScreen({ onSuccess, onBackToOnboarding }: AuthScreenProps) {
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
          setAvailability({
            available: res.available,
            reason: res.reason,
            checkedFor: res.username,
          });
        }
      } catch {
        if (!cancelled) setAvailability(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username, mode]);

  const passwordStrength = useMemo(() => {
    if (!password) return { label: '', pct: 0, color: '#E5E7EB' };
    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    if (score <= 1) return { label: 'Weak', pct: 30, color: '#F26A6A' };
    if (score === 2) return { label: 'Fair', pct: 60, color: '#FFE14D' };
    return { label: 'Strong', pct: 100, color: '#9CE0EE' };
  }, [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const res = await api.signup({ fullName, username, password });
        onSuccess(res.token, res.user, res.activityDays);
      } else {
        const res = await api.login({ identifier, password });
        onSuccess(res.token, res.user, res.activityDays);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#FFFDF7] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-[440px]">
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onBackToOnboarding}
            className="px-3.5 py-1.5 bg-[#FFFFFF] text-xs font-bold neo-btn-sm"
          >
            ← Welcome
          </button>
          <span className="px-3.5 py-1.5 bg-[#E8E0FF] text-xs font-bold neo-btn-sm">
            @itsalok.in
          </span>
        </div>

        <div className="neo-card p-6">
          <div className="inline-block px-3 py-1 bg-[#FFF3B0] border-2 border-[#111111] rounded-full text-xs font-bold mb-3">
            {mode === 'signup' ? 'INSTANT CUSTOM INBOX' : 'WELCOME BACK'}
          </div>
          <h1 className="font-display text-[28px] font-bold leading-tight text-[#111111]">
            {mode === 'signup' ? 'Claim your @itsalok.in' : 'Login to My Mail'}
          </h1>
          <p className="mt-1 text-sm font-medium text-[#52525B]">
            {mode === 'signup'
              ? 'Receive-only inbox & 5-day smart OTP vault. Free forever.'
              : 'Access your @itsalok.in inbox and reset your 7-day timer.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' ? (
              <>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide mb-1.5">
                    Full Name
                  </label>
                  <div className="neo-input flex items-center px-3.5 h-12 gap-2.5">
                    <User className="w-5 h-5 shrink-0 stroke-[2.2]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alok Sharma"
                      className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-[#A1A1AA]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide">
                      Desired Email Username
                    </label>
                    <button
                      type="button"
                      onClick={() => setUsername(generateRandomHandle())}
                      className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 bg-[#FFF3B0] border-[1.5px] border-[#111111] rounded-full hover:bg-[#FFE14D]"
                    >
                      <Dices className="w-3.5 h-3.5" /> Random
                    </button>
                  </div>
                  <div className="neo-input flex items-center pl-3.5 pr-1.5 h-12 gap-2">
                    <Mail className="w-5 h-5 shrink-0 stroke-[2.2]" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                      placeholder="yourname"
                      className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-[#A1A1AA]"
                    />
                    <span className="shrink-0 px-2.5 py-1.5 bg-[#FFE14D] border-2 border-[#111111] rounded-xl text-xs font-bold">
                      @itsalok.in
                    </span>
                  </div>
                  {checkingUsername && (
                    <p className="mt-1.5 text-xs font-semibold text-[#71717A]">Checking availability...</p>
                  )}
                  {!checkingUsername && availability && (
                    <div className="mt-2">
                      {availability.available ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#9CE0EE] border-2 border-[#111111] rounded-full text-xs font-bold">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" /> Available! ({availability.checkedFor}@itsalok.in)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#FFE0E6] border-2 border-[#111111] rounded-full text-xs font-bold">
                          <X className="w-3.5 h-3.5 stroke-[2.5]" /> {availability.reason || 'Taken — try another'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide mb-1.5">
                  Username or Email
                </label>
                <div className="neo-input flex items-center px-3.5 h-12 gap-2.5">
                  <Mail className="w-5 h-5 shrink-0 stroke-[2.2]" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="yourname or yourname@itsalok.in"
                    className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-[#A1A1AA]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide mb-1.5">
                Password
              </label>
              <div className="neo-input flex items-center px-3.5 h-12 gap-2.5">
                <Lock className="w-5 h-5 shrink-0 stroke-[2.2]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-[#A1A1AA]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="p-1 text-[#111111]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'signup' && password.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex-1 h-2 bg-[#FAF6EE] border border-[#111111] rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{ width: `${passwordStrength.pct}%`, backgroundColor: passwordStrength.color }}
                    />
                  </div>
                  <span className="text-[11px] font-bold">{passwordStrength.label}</span>
                </div>
              )}
            </div>

            {mode === 'signup' && (
              <div className="flex items-start gap-2 p-3 bg-[#FAF6EE] border-2 border-[#111111] rounded-2xl text-xs font-semibold text-[#3F3F46]">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#111111]" />
                <span>
                  Inactive accounts auto-reset after <strong>7 days</strong>. OTPs auto-expire in{' '}
                  <strong>5 days</strong>.
                </span>
              </div>
            )}

            {error && (
              <div className="p-3 bg-[#FFE0E6] border-2 border-[#111111] rounded-2xl text-xs font-bold text-[#111111]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-13 py-3.5 bg-[#FFE14D] text-[#111111] font-display font-bold text-base neo-btn disabled:opacity-60"
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating Inbox...'
                  : 'Signing In...'
                : mode === 'signup'
                  ? 'Create My Mail'
                  : 'Login to Inbox'}
            </button>
          </form>

          <div className="mt-5 text-center text-sm font-semibold text-[#52525B]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className="text-[#111111] font-extrabold underline decoration-2 underline-offset-4"
                >
                  Login
                </button>
              </>
            ) : (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('signup');
                  }}
                  className="text-[#111111] font-extrabold underline decoration-2 underline-offset-4"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
