<div align="center">

# My Mail

**Your private `@itsalok.in` inbox & 5-day smart OTP vault — calm, fast, and 100% free.**

[![Web App](https://img.shields.io/badge/Web_App-mail.itsalok.in-18181B?style=for-the-badge)](https://mail.itsalok.in)
[![Latest Release](https://img.shields.io/badge/Android_APK-v1.0.0-ECE6FF?style=for-the-badge&labelColor=18181B)](https://github.com/ikykalok/mail/releases/latest)
[![Android CI](https://img.shields.io/github/actions/workflow/status/ikykalok/mail/android-release.yml?branch=main&style=for-the-badge&label=Android%20Build)](https://github.com/ikykalok/mail/actions/workflows/android-release.yml)
[![Stack](https://img.shields.io/badge/Rust_%2B_Kotlin-Compose-FFF4B8?style=for-the-badge&labelColor=18181B)](#tech-stack)
[![Hosting](https://img.shields.io/badge/Cloudflare-Free_Tier-E8F8EF?style=for-the-badge&labelColor=18181B)](#how-auto-cleanup-works)

[Open Web App (`mail.itsalok.in`)](https://mail.itsalok.in) · [Download Android APK (`v1.0.0`)](https://github.com/ikykalok/mail/releases/latest)

</div>

---

## Why My Mail?

- **Instant Custom `@itsalok.in` Address** — Pick any available handle, protect it with a password, and sync seamlessly between Web and Android.
- **5-Day Smart OTP Vault** — Automatically extracts 4–8 digit verification codes and confirmation links, with 1-tap copy and a direct **Copy OTP** button in Android notifications.
- **7-Day Inactivity Auto-Recycle** — Keeps handles fresh and privacy-first: opening the app or web inbox resets your 7-day timer; unused accounts wipe cleanly.
- **Minimalist Paper & Pastel Light UI** — Calm white paper canvas, soft pastel stationery notes, crisp charcoal pill actions, and zero clutter.
- **100% Free-Tier Cloudflare + Native Rust Speed** — Runs on Cloudflare Email Routing, Workers, D1 SQLite, and Pages (`$0/month`), paired with a native Rust core on Android for HTML sanitization and tracker blocking.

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
├── web/        # Minimalist Paper & Pastel React PWA deployed to mail.itsalok.in
├── rust-core/  # Native Rust OTP extractor, HTML sanitizer & tracker blocker (UniFFI)
├── android/    # Native Kotlin + Jetpack Compose Android app (com.ikykalok.Mail)
├── .github/    # Automated Rust + Signed APK GitHub Release & Cloudflare Pages CI workflows
├── RELEASE.md  # Structured release notes read by GitHub Actions & the in-app updater
└── version.properties
```

---

## How Auto-Cleanup Works

- **5-Day OTP Auto-Expiry:** Extracted OTP codes and OTP-tagged messages expire automatically after **5 days** (`432,000s`) and are purged by an hourly Cloudflare Cron (`0 * * * *`).
- **7-Day Inactivity Recycle:** Every login, inbox open, or **Keep Active** tap resets your **7-day** (`604,800s`) timer. Accounts inactive for 7 full days are permanently wiped and their `@itsalok.in` username becomes immediately available again.
