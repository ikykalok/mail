import { describe, expect, it } from 'vitest';
import { extractOtpAndLinks } from './otpExtractor';
import { detectImportance } from '../emailHandler';
import { encryptSecret, decryptSecret } from './crypto';
import { sendViaResend } from '../routes/compose';
import { isUserExpired } from './activity';
import type { Env, UserRow } from '../types';

describe('extractOtpAndLinks', () => {
  it('extracts standard 6-digit OTP code from subject/body', () => {
    const out = extractOtpAndLinks(
      'Your verification code is 482910',
      'Use code 482910 to sign in. Expires in 10 minutes.',
      null,
    );
    expect(out.otpCode).toBe('482910');
  });

  it('ignores plain years like 2026', () => {
    const out = extractOtpAndLinks(
      'Annual Newsletter 2026',
      'Copyright 2026 Example Corp. Your invoice total is $1200.',
      null,
    );
    expect(out.otpCode).toBeNull();
  });

  it('extracts verification URL alongside OTP', () => {
    const out = extractOtpAndLinks(
      'Confirm your email',
      'Click https://example.com/auth/verify?token=abc12345 or enter code 918273',
      null,
    );
    expect(out.otpCode).toBe('918273');
    expect(out.verificationUrl).toBe('https://example.com/auth/verify?token=abc12345');
  });

  it('extracts alphanumeric code when preceded by code keyword', () => {
    const out = extractOtpAndLinks(
      'Login code',
      'Verification code: AB492X',
      null,
    );
    expect(out.otpCode).toBe('AB492X');
  });

  it('detects important messages from keywords or OTP', () => {
    expect(detectImportance('Action Required: Unpaid Invoice', 'Please settle invoice #123.', null)).toBe(true);
    expect(detectImportance('Weekly digest', 'Here are top articles from this week.', null)).toBe(false);
    expect(detectImportance('Login attempt', 'Code below', '482910')).toBe(true);
  });

  it('encrypts and decrypts OAuth tokens using AES-GCM', async () => {
    const secret = 'test-encryption-key-material-32bytes!!';
    const cipher = await encryptSecret('ya29.sample-refresh-token', secret);
    expect(cipher).not.toContain('sample-refresh-token');
    const plain = await decryptSecret(cipher, secret);
    expect(plain).toBe('ya29.sample-refresh-token');
  });

  it('enforces Resend custom-domain-only guardrail and permanent account policy', async () => {
    const fakeEnv = {
      EMAIL_DOMAIN: 'itsalok.in',
      RESEND_API_KEY: 're_test',
    } as unknown as Env;

    await expect(
      sendViaResend(fakeEnv, {
        fromName: 'Gmail User',
        fromEmail: 'someone@gmail.com',
        to: ['target@example.com'],
        cc: [],
        bcc: [],
        subject: 'Hi',
        text: 'Body',
        attachments: [],
      }),
    ).rejects.toThrow(/restricted strictly to custom @itsalok\.in/);

    const oldUser: UserRow = {
      id: 'u1',
      full_name: 'Alok',
      username: 'alok',
      email: 'alok@itsalok.in',
      password_hash: 'x',
      created_at: 1000,
      last_active_at: 1000,
      total_received: 5,
      trackers_blocked: 0,
    };
    expect(await isUserExpired(oldUser, fakeEnv, 999_999_999)).toBe(false);
  });
});
