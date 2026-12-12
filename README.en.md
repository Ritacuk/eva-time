<div align="center">

# ⏱️ EVA-Time (EVA Chrono)

**Turn Any Spare Phone, Tablet, or Desktop into an Iconic Evangelion "Active Time Limit" Clock & Custom Photo Clock**

*Free & Open Source · 100% Local & Offline · Zero Accounts, Zero Cloud, Zero Ads · Windows / macOS / Linux / Android / Web*

[![Release](https://img.shields.io/github/v/release/Ritacuk/eva-time?include_prereleases&label=Release&color=EA580C)](https://github.com/Ritacuk/eva-time/releases)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%203.0-10B981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android%20%7C%20Web-2563EB)](#downloads--installation)

[简体中文](./README.md) | **English** | [🌐 Project Showcase](https://ritacuk.github.io/eva-time/)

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

---

## Downloads & Installation

Grab the ready-to-run builds from the [**v0.0.1 Releases Page**](https://github.com/Ritacuk/eva-time/releases/tag/v0.0.1):

| Platform | Download | How to Run |
| :--- | :--- | :--- |
| **Windows 10 / 11 (x64)** | `eva-chrono-windows-x64-setup.exe` (Installer)<br>`eva-chrono-windows-x64-portable.exe` (Portable) | Run the installer, or launch the portable `.exe` directly |
| **macOS (Apple Silicon)** | `eva-chrono-macos-aarch64.dmg` | Open the DMG and drag the app to `Applications` |
| **Android Phone / Tablet** | `eva-chrono-android-universal.apk` | Transfer to your device and install |
| **Linux (x86_64)** | `eva-chrono-linux-x86_64.AppImage` / `.deb` | `chmod +x` and run the AppImage, or install the `.deb` |
| **Web / Offline PWA** | `eva-chrono-web-pwa.zip` | Unzip, run `python3 -m http.server 8080`, and open in browser |

---

## Run from Source

```bash
git clone https://github.com/Ritacuk/eva-time.git
cd eva-time
npm ci
npm run dev
# Open http://localhost:4173
```

---

## Credits & License

- Built on top of the open-source [EVA-UI-Pannel](https://gitee.com/AmadeusC204/eva-ui-pannel) project and licensed under [AGPL-3.0](./LICENSE).
- No commercial fonts are bundled; you can import any font you own locally inside the app.
