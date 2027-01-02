<div align="center">

<img src="assets/app-icon-source.png" alt="My Mail Icon" width="84" height="84" />

# My Mail

**Your private `@itsalok.in` workspace mail & smart OTP vault — fast, modern, and 100% free.**

[![Web App](https://img.shields.io/badge/Web_App-mail.itsalok.in-111827?style=for-the-badge)](https://mail.itsalok.in)
[![Latest Release](https://img.shields.io/badge/Android_APK-v1.0.1-2589FF?style=for-the-badge&labelColor=111827)](https://github.com/ikykalok/mail/releases/latest)
[![Android CI](https://img.shields.io/github/actions/workflow/status/ikykalok/mail/android-release.yml?branch=main&style=for-the-badge&label=Android%20Build)](https://github.com/ikykalok/mail/actions/workflows/android-release.yml)
[![Stack](https://img.shields.io/badge/Rust_%2B_Kotlin-Compose-EDE9FE?style=for-the-badge&labelColor=111827)](#tech-stack)
[![Free Tier](https://img.shields.io/badge/Cloudflare-Free_Tier-E8F8EF?style=for-the-badge&labelColor=111827)](#privacy--auto-cleanup)

[Open Web App (`mail.itsalok.in`)](https://mail.itsalok.in) · [Download Android APK (`v1.0.1`)](https://github.com/ikykalok/mail/releases/latest)

</div>

---

## Why My Mail?

- **Multi-Account `@itsalok.in` Switcher** — Claim multiple custom `@itsalok.in` mailboxes and switch between them in 1 click from the left account rail.
- **Full Compose, Send & Attachments** — Write, reply, forward, save drafts, and send files (with instant internal `@itsalok.in` delivery + **Secured by My Mail** attachment cards).
- **AI Features & 5-Day OTP Vault** — Smart priority highlights, 1-click email summaries, quick replies, 4–8 digit OTP extraction, and direct notification shade **Copy OTP** actions.
- **Folders, Calendar & Tasks** — Organize mail into custom folders, track to-dos linked to emails, and manage calendar events in one clean light workspace.
- **100% Free & Privacy-First** — Zero paywalls (`50 MB` free storage per mailbox) powered by Cloudflare Email Routing, Workers, D1 SQLite, and Pages (`$0/month`), plus a native Rust core on Android.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend & Email Routing** | Cloudflare Workers (`fetch` + `email` Catch-All + Cron), D1 SQLite, `postal-mime`, Web Crypto PBKDF2 + HS256 JWT, SSE |
| **Web App (`mail.itsalok.in`)** | React 19, TypeScript, Vite, Tailwind CSS, DOMPurify, PWA + Service Worker on Cloudflare Pages |
| **Android App (`com.ikykalok.Mail`)** | Kotlin, Jetpack Compose, Material 3, Room, `EncryptedSharedPreferences`, OkHttp SSE, `WorkManager` |
| **Native Core (`rust-core`)** | Pure Rust (`ammonia`, `regex`, `sha2`) compiled via `cargo-ndk` + UniFFI (`arm64-v8a`, `armeabi-v7a`) |
| **CI/CD & Releases** | GitHub Actions (`android-release.yml` + `deploy-web.yml`) with permanent release keystore signing |

---

## Project Structure

```text
mail/
├── backend/    # Cloudflare Worker API, Email Routing Catch-All, Cron cleanup & D1 migrations
├── web/        # Workspace Mail React PWA deployed to mail.itsalok.in
├── rust-core/  # Native Rust OTP extractor, HTML sanitizer & tracker blocker (UniFFI)
├── android/    # Native Kotlin + Jetpack Compose Android app (com.ikykalok.Mail)
├── assets/     # Master uncropped app icon source
├── .github/    # Automated Rust + Signed APK GitHub Release & Cloudflare Pages CI workflows
├── RELEASE.md  # Structured release notes read by GitHub Actions & the in-app updater
└── version.properties
```

---

## Privacy & Auto-Cleanup

- **Silent 7-Day Activity Refresh:** Opening My Mail, switching accounts, or reading/sending mail silently keeps all your saved `@itsalok.in` accounts active automatically (`Settings → Account Activity & Retention`). Accounts completely inactive for **7 consecutive days** are wiped and their handle becomes available again.
- **5-Day OTP Auto-Expiry:** Extracted OTP codes auto-expire after **5 days** (`432,000s`) and are purged cleanly by an hourly Cloudflare Cron (`0 * * * *`).
