# My Mail — Release Notes

## v1.0.1
**Release Date:** 2027-01-02
**App Version:** My Mail v1.0.1

### Highlights
- **Unlimited Multi-Account Workspace (Gmail OAuth 2.0 + Custom `@itsalok.in`):** Connect unlimited `@gmail.com` accounts via Google OAuth alongside unlimited `@itsalok.in` mailboxes in the left account rail with instant 1-tap switching.
- **Resend External Sending (`@itsalok.in` Only) + Native Google Gmail API Sending:** External recipients from `@itsalok.in` deliver cleanly via Resend with attachments (internal `@itsalok.in` delivers instantaneously), while Gmail accounts send directly through Google Gmail API with RFC 2822 threading.
- **100% Permanent Mailboxes, Emails & OTPs:** Removed all 7-day inactivity wipes and 5-day OTP auto-expiry timers — everything stays permanently until you delete it.
- **Workspace Redesign & Speed Optimizations:** Crisp Light Workspace UI with glossy blue **`+ Compose email`**, AI Features & OTP Vault, Calendar, Tasks & To-dos, Custom Folders, uncropped brand icon, stale-while-revalidate caching, and native Rust core fixes (`EmailDetailScreen`).

---

## v1.0.0
**Release Date:** 2027-01-01
**App Version:** My Mail v1.0.0

### Highlights
- Initial public release of My Mail (`@itsalok.in`) across Android and `https://mail.itsalok.in`.
- Live production backend powered by Cloudflare Workers, D1 SQLite, and Cloudflare Email Routing (`*@itsalok.in`).
