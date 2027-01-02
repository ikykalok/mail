import { describe, expect, it } from 'vitest';
import { extractOtpAndLinks } from './otpExtractor';
import { validateUsername } from './validation';
import { detectImportance } from '../emailHandler';

describe('extractOtpAndLinks', () => {
  it('extracts standard 6-digit OTP and verification link while ignoring years and prices', () => {
    const res = extractOtpAndLinks(
      'Your My Mail verification code',
      'Copyright 2026. Your invoice total is $49.99. Your verification code is 482910. Click https://example.com/verify?token=abc123 to confirm.',
      '<p>Use code <b>482910</b></p><img src="https://track.example.com/open?id=1" width="1" height="1" />',
    );
    expect(res.otpCode).toBe('482910');
    expect(res.verificationUrl).toBe('https://example.com/verify?token=abc123');
    expect(res.trackersBlocked).toBe(1);
    expect(res.hasExternalImages).toBe(true);
  });

  it('ignores years and prices when no OTP exists', () => {
    const res = extractOtpAndLinks(
      'Receipt from 2026 Store',
      'Thank you for your order #123456 on Jan 1, 2026. Total paid: ₹1500.',
      null,
    );
    expect(res.otpCode).toBeNull();
  });

  it('extracts hyphenated OTPs like 123-456', () => {
    const res = extractOtpAndLinks(
      'Login code',
      'Your login passcode is 123-456 and expires in 10 minutes.',
      null,
    );
    expect(res.otpCode).toBe('123456');
  });
});

describe('validateUsername', () => {
  it('blocks reserved usernames and invalid patterns', () => {
    expect(validateUsername('admin').valid).toBe(false);
    expect(validateUsername('support').valid).toBe(false);
    expect(validateUsername('ab').valid).toBe(false);
    expect(validateUsername('alok..dev').valid).toBe(false);
    expect(validateUsername('alok.dev').valid).toBe(true);
    expect(validateUsername('alok_99@itsalok.in').username).toBe('alok_99');
  });
});

describe('detectImportance', () => {
  it('flags OTPs and urgent invoice emails as important', () => {
    expect(detectImportance('Code', 'Use 123456', '123456')).toBe(true);
    expect(detectImportance('Action Required: Unpaid Invoice', 'Please settle invoice #123', null)).toBe(true);
    expect(detectImportance('Weekend newsletter', 'Check out our blog posts.', null)).toBe(false);
  });
});
