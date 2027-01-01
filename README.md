# My Mail (`@itsalok.in`)

**My Mail** is an ultra-fast, privacy-first, receive-only custom email & OTP platform powered by `itsalok.in`, running 100% on the Cloudflare Free Tier with a web app at [`https://mail.itsalok.in`](https://mail.itsalok.in) and a native **Rust + Kotlin (Jetpack Compose)** Android app (`com.ikykalok.Mail`).

## Architecture

```
Inbound Email (*@itsalok.in)
        │
        ▼ (Cloudflare Email Routing Catch-All)
Cloudflare Worker (`my-mail-api`)
  ├── postal-mime parser + smart OTP & verification link extractor
  ├── Remote tracker pixel detection & HTML metadata
  ├── D1 SQLite (`my-mail-db`) — 5-day OTP expiry & 7-day inactivity purge
  ├── Hourly Cron (`0 * * * *`) — recycles inactive @itsalok.in handles
  └── REST + SSE Realtime API (`https://api.itsalok.in` / `https://mail.itsalok.in/api/*`)
        │
        ├──► Web App (`web/` -> Cloudflare Pages `https://mail.itsalok.in`)
        └──► Android App (`android/` + `rust-core/` -> `com.ikykalok.Mail`)
```

## Monorepo Structure

- `backend/` — Cloudflare Worker (API + Email Routing Catch-All + Hourly Cron + D1 migrations)
- `web/` — React + TypeScript + Tailwind Soft Pastel Neo-Brutalist Web App & PWA
- `rust-core/` — Native Rust library (`otp`, `sanitizer`, `crypto`, `cache`) compiled via `cargo-ndk` + UniFFI
- `android/` — Native Kotlin + Jetpack Compose Android App with high-priority OTP notifications & In-App Updater
- `.github/workflows/android-release.yml` — Automated Rust + NDK + Signed APK build & GitHub Release pipeline
