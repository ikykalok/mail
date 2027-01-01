# My Mail — Release Notes

## v1.0.0
**Release Date:** 2027-01-01
**App Version:** My Mail v1.0.0

### Highlights
- Calm **Minimalist Paper & Soft Pastel Stationery** Light UI across Android and `https://mail.itsalok.in`.
- Live production backend powered by Cloudflare Workers, D1 SQLite, Email Routing (`*@itsalok.in`), and hourly auto-cleanup Cron.

### New Features
- Instant `@itsalok.in` username claiming with real-time availability check and password-protected sync across Web and Android.
- Rust-powered HTML sanitizer, remote tracker blocker, and smart OTP + verification link extractor.
- Dedicated **5-Day OTP Vault** with 1-tap copy & direct notification shade **Copy OTP** button.
- Live **7-Day Activity Countdown** (`Days`, `Hours`, `Minutes`) with automatic handle recycling on inactivity.
- Real-time SSE inbox updates and built-in GitHub Release APK updater.

### Performance & Security
- Native Rust (`arm64-v8a`, `armeabi-v7a`) + Jetpack Compose with R8 minification.
- Permanent release keystore signing for seamless in-place updates without uninstalling.
