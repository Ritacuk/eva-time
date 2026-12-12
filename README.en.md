<div align="center">

# ⏱️ EVA-Time (EVA Chrono)

**Turn Any Spare Phone, Tablet, or Desktop into an Iconic Evangelion "Active Time Limit" Clock & Custom Photo Clock**

*Free & Open Source · 100% Local & Offline · Zero Accounts, Zero Cloud, Zero Ads · Windows / macOS / Linux / Android / Web*

[![Release](https://img.shields.io/github/v/release/RiSASic/eva-time?include_prereleases&label=Release&color=EA580C)](https://github.com/RiSASic/eva-time/releases)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%203.0-10B981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android%20%7C%20Web-2563EB)](#downloads--installation)

[简体中文](./README.md) | **English** | [🌐 Project Showcase](https://risasic.github.io/eva-time/)

</div>

---

## What Is EVA-Time? (In Plain English)

Have an **old phone or tablet** gathering dust that would make a great desk clock—or want a **sleek countdown / photo clock** on your PC screen without ads, subscriptions, or forced logins?

**EVA-Time gives you two modes in one clean, completely offline app:**
- **Classic EVA Mode**: Faithful Evangelion "Active Time Limit" digital display with boot-up animation, alert lights, `POWER`, `INTERNAL / EXTERNAL`, `EOE / ROE`, `THE BEAST`, and `Escape` controls;
- **Custom Photo Clock Mode**: Import your own photos and wallpapers, drag and resize the clock anywhere on screen, load your own local fonts, and run smooth slideshows;
- **Shared Timer & 100% Privacy**: Start a countdown in EVA mode and switch to Photo mode without losing a single millisecond. Everything stays on your device—no servers, no accounts, no tracking.

---

## Key Features

### 1. ⚡ Authentic EVA "Active Time Limit" Display (Synced with Upstream 1.8)
- Faithful armor framing, seven-segment digits, boot/alert/beast animations across all three themes **EOE / ROE / ROE EVA-05**, **Blue Reserve Filter (`F`)**, **A.T. Field Dusk Filter (`G`)**, and quick toggling between **Countdown → 24H → 12H**;
- Supports **1s–24h wide countdowns** (auto-switching to 6-digit display at 10+ minutes) and **timed trigger rules** (countdown/clock triggers for red/blue/AT/beast), unified inside the main Settings drawer for both desktop and touchscreens;
- Automatically switches to landscape on Android in EVA mode and unlocks orientation when you switch back to Photo mode.

### 2. 🖼️ Fully Customizable Photo Clock
- Batch-import local images, drag to reorder scenes, and run sequential or non-repeating random slideshows;
- Drag, pinch, or arrow-key nudge the time and date box right on the canvas, with separate saved layouts for portrait and landscape;
- Import your own local `TTF / OTF / WOFF / WOFF2` fonts and customize Chinese, English, or Japanese date formats.

### 3. 🛡️ Built-In OLED Screen Protection
- Subtle circular pixel drift (plus optional 144-minute disc path), soft dimmer overlay, idle black-screen tap-to-wake, wake lock, and power-saving mode to help reduce OLED burn-in risk.

### 4. 📦 One-Click Local Backup & Restore
- Export a single SHA-256 verified `.evabackup` bundle containing all your scenes, original photos, fonts, and settings—and restore it seamlessly on another phone, PC, or browser.

### 5. 🖥️ Desktop Widget Controls (Windows / macOS / Linux)
- Toggle normal, borderless, or fullscreen modes, always-on-top pinning, drag-to-move window, and quick right-click settings.

### 6. 🔄 Zero-Server Update Checker
- Check for official updates manually in **Settings → About & Updates** or opt into 24-hour automatic checks (off by default to preserve 100% offline behavior);
- Queries GitHub Releases and verified `update.json` metadata directly with platform/architecture matching and SHA-256 checksums.

---

## Downloads & Installation

Grab the ready-to-run builds from the [**v0.0.2 Releases Page**](https://github.com/RiSASic/eva-time/releases/tag/v0.0.2) (or [Latest Release](https://github.com/RiSASic/eva-time/releases/latest)):

| Platform | Download | Signing & How to Run |
| :--- | :--- | :--- |
| **Windows 10 / 11 (x64)** | `EVA-Time-v0.0.2-windows-x64-setup.exe` (Installer)<br>`EVA-Time-v0.0.2-windows-x64-portable.zip` (Portable) | Unsigned (Windows SmartScreen may prompt); run installer or extract portable ZIP |
| **macOS (Apple Silicon arm64)** | `EVA-Time-v0.0.2-macos-arm64.dmg` | Ad-hoc signed / unnotarized (right-click Open on first launch); drag to `Applications` |
| **Android Phone / Tablet** | `EVA-Time-v0.0.2-android-universal.apk` | Signed with official project release keystore (in-place upgrade from `v0.0.1`) |
| **Linux (x86_64)** | `EVA-Time-v0.0.2-linux-x86_64.AppImage` / `.deb` | Unsigned; `chmod +x` and run the AppImage, or install the `.deb` |
| **Web / Offline PWA** | `EVA-Time-v0.0.2-web-pwa.zip` | Unzip, run `python3 -m http.server 8080`, and open in browser |

> **Repository / Origin Migration Note**: The official repository is now `RiSASic/eva-time` (`https://risasic.github.io/eva-time/`). If you have local photos/settings stored on a previous web origin, export a `.evabackup` from the old site and import it on the new site for lossless migration.

---

## Run from Source

```bash
git clone https://github.com/RiSASic/eva-time.git
cd eva-time
npm ci
npm run dev
# Open http://localhost:4173
```

---

## Credits & License

- Built on top of the open-source [EVA-UI-Pannel](https://gitee.com/AmadeusC204/eva-ui-pannel) project and licensed under [AGPL-3.0](./LICENSE).
- No commercial fonts are bundled; you can import any font you own locally inside the app.
