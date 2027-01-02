<div align="center">

<img src="assets/app-icon-source.png" alt="My Mail Icon" width="84" height="84" />

# My Mail

**Your permanent `@itsalok.in` & unlimited Gmail workspace — fast, modern, and 100% free.**

[![Web App](https://img.shields.io/badge/Web_App-mail.itsalok.in-111827?style=for-the-badge)](https://mail.itsalok.in)
[![Latest Release](https://img.shields.io/badge/Android_APK-v1.0.1-2589FF?style=for-the-badge&labelColor=111827)](https://github.com/ikykalok/mail/releases/latest)
[![Android CI](https://img.shields.io/github/actions/workflow/status/ikykalok/mail/android-release.yml?branch=main&style=for-the-badge&label=Android%20Build)](https://github.com/ikykalok/mail/actions/workflows/android-release.yml)
[![Stack](https://img.shields.io/badge/Rust_%2B_Kotlin-Compose-EDE9FE?style=for-the-badge&labelColor=111827)](#tech-stack)
[![Free Tier](https://img.shields.io/badge/Cloudflare-Free_Tier-E8F8EF?style=for-the-badge&labelColor=111827)](#permanent-storage--privacy)

[Open Web App (`mail.itsalok.in`)](https://mail.itsalok.in) · [Download Android APK (`v1.0.1`)](https://github.com/ikykalok/mail/releases/latest)

</div>

---

## Why My Mail?

- **Unlimited Gmail + Custom `@itsalok.in` Switcher** — Connect unlimited Google Gmail accounts (OAuth 2.0) and create unlimited `@itsalok.in` addresses side-by-side in one scrollable left rail.
- **Dual-Engine Sending** — Custom `@itsalok.in` sends external mail via **Resend API** (and delivers internal `@itsalok.in` mail in `<1s`), while connected Gmail accounts send directly through **Google's official Gmail API**.
- **AI Features & Smart OTP Vault** — Smart priority banners, 1-click summaries, quick replies, 4–8 digit OTP extraction, and direct notification shade **Copy OTP** actions.
- **Folders, Calendar, Tasks & Attachments** — Organize with folders/Gmail labels, manage to-dos, schedule events, and download attachments from crisp **Secured by My Mail** cards.
- **100% Free & Zero-Lag Speed** — Native Rust core + Kotlin/Compose on Android (`arm64-v8a` / `armeabi-v7a`) paired with Cloudflare Workers Edge, D1 SQLite, and React/Vite PWA (`$0/month`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend & Email Routing** | Cloudflare Workers (`fetch` + `email` Catch-All), D1 SQLite, Google Gmail API, Resend API, `postal-mime`, AES-256-GCM + HS256 JWT, SSE |
| **Web App (`mail.itsalok.in`)** | React 19, TypeScript, Vite, Tailwind CSS, DOMPurify, PWA + Service Worker on Cloudflare Pages |
| **Android App (`com.ikykalok.Mail`)** | Kotlin, Jetpack Compose, Material 3, Room, `EncryptedSharedPreferences`, Chrome Custom Tabs, OkHttp SSE, `WorkManager` |
| **Native Core (`rust-core`)** | Pure Rust (`ammonia`, `regex`, `sha2`) compiled via `cargo-ndk` + UniFFI (`arm64-v8a`, `armeabi-v7a`) |
| **CI/CD & Releases** | GitHub Actions (`android-release.yml` + `deploy-web.yml`) with permanent release keystore signing |

---

## Project Structure

```text
mail/
├── backend/    # Cloudflare Worker API, Gmail OAuth + REST proxy, Resend sender, Email Catch-All & D1
├── web/        # Workspace Mail React PWA deployed to mail.itsalok.in
├── rust-core/  # Native Rust OTP extractor, HTML sanitizer & tracker blocker (UniFFI)
├── android/    # Native Kotlin + Jetpack Compose Android app (com.ikykalok.Mail)
├── assets/     # Master uncropped app icon source
├── .github/    # Automated Rust + Signed APK GitHub Release & Cloudflare Pages CI workflows
├── RELEASE.md  # Structured release notes read by GitHub Actions & the in-app updater
└── version.properties
```

---

## Permanent Storage & Privacy

- **Permanent Mailboxes & OTPs (Zero Auto-Delete):** Your `@itsalok.in` accounts, connected Gmail sessions, emails, attachments, and extracted OTP codes stay saved permanently until you manually delete them.
- **Encrypted OAuth Tokens:** Google `access_token` and `refresh_token` credentials are encrypted at rest with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) and silently auto-refreshed server-side.
