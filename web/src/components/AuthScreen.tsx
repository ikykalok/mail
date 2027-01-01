import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Dices, Eye, EyeOff, Lock, Mail, Sparkles, User, X } from 'lucide-react';
import { api, UserProfile } from '../lib/api';

interface AuthScreenProps {
  onSuccess: (token: string, user: UserProfile, activityDays: string[]) => void;
  onBackToOnboarding: () => void;
}

const ADJECTIVES = ['swift', 'sunny', 'mint', 'pixel', 'nova', 'crisp', 'lucky', 'calm', 'clear'];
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

  const strengthLevel = useMemo(() => {
    if (!password) return 0;
    let score = 1;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    return score;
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
    <div className="min-h-screen w-full bg-[#FFFFFF] paper-glow-top flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-[440px]">
        <div className="flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={onBackToOnboarding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold paper-btn-secondary"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.8]" /> Welcome
          </button>

          <div className="px-3.5 py-1.5 bg-[#FFF4B8] -rotate-2 rounded-md shadow-[0_4px_12px_rgba(24,24,27,0.06)]">
            <span className="font-hand font-semibold text-base text-[#18181B]">
              Ready in 10 seconds ✨
            </span>
          </div>
        </div>

        <div className="paper-card p-6 sm:p-7">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#ECE6FF] text-[#3F2D85] rounded-full text-[11px] font-semibold">
            <Sparkles className="w-3 h-3" />
            {mode === 'signup' ? '@itsalok.in inbox' : 'Welcome back'}
          </span>

          <h1 className="mt-3 font-display text-[26px] font-bold tracking-[-0.02em] text-[#18181B]">
            {mode === 'signup' ? 'Claim your @itsalok.in' : 'Sign in to My Mail'}
          </h1>
          <p className="mt-1 text-sm text-[#6E6E77]">
            {mode === 'signup'
              ? 'Receive-only inbox with a 5-day smart OTP vault.'
              : 'Access your @itsalok.in inbox and reset your 7-day clock.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#6E6E77] mb-1.5">
                    Full Name
                  </label>
                  <div className="paper-input flex items-center px-3.5 h-12 gap-2.5">
                    <User className="w-4 h-4 shrink-0 text-[#6E6E77] stroke-[1.8]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alok Sharma"
                      className="w-full bg-transparent text-sm font-medium text-[#18181B] outline-none placeholder:text-[#9A9AA3]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#6E6E77]">
                      Desired Username
                    </label>
                    <button
                      type="button"
                      onClick={() => setUsername(generateRandomHandle())}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 bg-[#F7F4F0] hover:bg-[#ECE8E2] text-[#18181B] rounded-full transition-colors"
                    >
                      <Dices className="w-3.5 h-3.5 stroke-[1.8]" /> Random
                    </button>
                  </div>
                  <div className="paper-input flex items-center pl-3.5 pr-1.5 h-12 gap-2">
                    <Mail className="w-4 h-4 shrink-0 text-[#6E6E77] stroke-[1.8]" />
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                      placeholder="yourname"
                      className="w-full bg-transparent text-sm font-medium text-[#18181B] outline-none placeholder:text-[#9A9AA3]"
                    />
                    <span className="shrink-0 px-3 py-1.5 bg-[#ECE6FF] text-[#3F2D85] rounded-xl text-xs font-semibold">
                      @itsalok.in
                    </span>
                  </div>

                  {checkingUsername && (
                    <p className="mt-1.5 text-xs text-[#9A9AA3]">Checking availability...</p>
                  )}
                  {!checkingUsername && availability && (
                    <div className="mt-2">
                      {availability.available ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#E8F8EF] text-[#14532D] rounded-full text-xs font-semibold">
                          <Check className="w-3.5 h-3.5 stroke-[2.2]" /> Available ({availability.checkedFor}@itsalok.in)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#FFE4E6] text-[#881337] rounded-full text-xs font-semibold">
                          <X className="w-3.5 h-3.5 stroke-[2.2]" /> {availability.reason || 'Taken — try another'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#6E6E77] mb-1.5">
                  Username or Email
                </label>
                <div className="paper-input flex items-center px-3.5 h-12 gap-2.5">
                  <Mail className="w-4 h-4 shrink-0 text-[#6E6E77] stroke-[1.8]" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="yourname or yourname@itsalok.in"
                    className="w-full bg-transparent text-sm font-medium text-[#18181B] outline-none placeholder:text-[#9A9AA3]"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#6E6E77]">Password</label>
                {mode === 'signup' && password.length > 0 && (
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4].map((step) => (
                      <span
                        key={step}
                        className={`w-2 h-2 rounded-full transition-colors ${
                          strengthLevel >= step ? 'bg-[#18181B]' : 'bg-[#ECE8E2]'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="paper-input flex items-center px-3.5 h-12 gap-2.5">
                <Lock className="w-4 h-4 shrink-0 text-[#6E6E77] stroke-[1.8]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full bg-transparent text-sm font-medium text-[#18181B] outline-none placeholder:text-[#9A9AA3]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="p-1 text-[#6E6E77] hover:text-[#18181B]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div className="px-3.5 py-2.5 bg-[#FFF4B8]/70 rounded-2xl text-xs font-medium text-[#5C4B00]">
                Inactive accounts auto-reset after 7 days • OTPs auto-clear after 5 days.
              </div>
            )}

            {error && (
              <div className="px-3.5 py-2.5 bg-[#FFE4E6] rounded-2xl text-xs font-semibold text-[#881337]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[54px] paper-btn-primary font-semibold text-[15px] disabled:opacity-60"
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

          <div className="mt-5 text-center text-sm text-[#6E6E77]">
            {mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                  className="text-[#18181B] font-semibold hover:underline underline-offset-4"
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
                  className="text-[#18181B] font-semibold hover:underline underline-offset-4"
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
