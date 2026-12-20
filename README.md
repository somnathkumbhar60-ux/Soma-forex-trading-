# Soma 5 EMA Algo — BTCUSD Mobile Trading App

A mobile-first Progressive Web App (PWA) and Android APK-ready trading workspace featuring the **Soma 5 EMA** strategy scanner, live BTCUSD charts, bar-by-bar replay, backtesting, and paper trading execution.

## Features
- **Live 5 EMA Canvas Chart** with candlestick rendering, amber EMA 5 curve, dashed alert boxes (`LOW > EMA 5` Short / `HIGH < EMA 5` Long), and Entry / SL / TP1 / TP2 levels.
- **TradingView Integration** preconfigured with `BINANCE:BTCUSDT`, 5 EMA, RSI, and Volume (with automatic offline fallback to the built-in Canvas chart).
- **Bar-by-Bar Replay** with play/pause, stepping, scrub slider, and `1x / 2x / 4x / 8x` speed controls.
- **Backdate Scanner & Summary** covering 24H, 3D, 7D, and 30D windows with win rate and Net R calculation.
- **Paper Order Desk & Wallet** ($100,000 demo balance, Market/Limit/Stop-Limit orders, 1x–100x leverage, auto 5 EMA SL/TP, live liquidation estimator, and persistent history in `localStorage`).
- **PWA & Offline Ready** with Web App Manifest, service worker caching, and install prompt.

## Build the Android APK on GitHub (Automated)
1. Push/sync this repository to GitHub.
2. Open the repository's **Actions** tab on GitHub.
3. Run or open the **Build Android APK** workflow (`.github/workflows/build-apk.yml` runs automatically on every push to `main` / `master`).
4. Download the **soma-5ema-debug-apk** artifact, unzip it, and install `app-debug.apk` on your Android device.

## Build Locally with Capacitor
```bash
npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```
The compiled APK will be saved to `android/app/build/outputs/apk/debug/app-debug.apk`.
