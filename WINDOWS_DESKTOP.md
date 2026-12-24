# LogBridge Windows Desktop Installer Guide

The web app uses **WebUSB** (great for quick read-only log inspection in Chrome/Edge). To **read and write Android partitions (`adb.exe`, `fastboot.exe`, `sideload`, `vbmeta`, `system`) with 100% accuracy** on Windows 10/11 without browser permission limits, build and install the **Electron desktop `.exe`**.

## Option A — Build Automatically on GitHub Actions (No Local Tools Needed)
1. Push this repository to GitHub.
2. Open **Actions → Build Windows Installer (.exe) → Run workflow**.
3. Wait for `windows-latest` to run `build-windows.ps1`, download Google's official `platform-tools-latest-windows.zip`, compile the app, and package the installer.
4. Download the artifact **`LogBridge-Windows-Installers`** and run `LogBridge-x64-nsis.exe` (or `LogBridge-x64-portable.exe`).

## Option B — Build Locally on Windows 10/11
Requirements: **Node.js 22+**, internet access once to fetch Google's `platform-tools`.

From the project folder:

```powershell
powershell -ExecutionPolicy Bypass -File build-windows.ps1
```

The script installs dependencies, downloads official Windows `platform-tools`, builds the Electron UI, and writes installers to `release/`:
- `LogBridge-x64-nsis.exe` (standard Windows installer with Start Menu & Desktop shortcuts)
- `LogBridge-x64-portable.exe` (runs directly without installing)

You can also run `npm run dist:win` after `npm install`.

## Required Windows USB Drivers (One-Time Setup)
- **Normal Android / ADB / Fastboot:** Install **Google USB Driver** (or OEM driver for your brand).
- **Symphony Innova 10 / MediaTek MT6765 BROM (`mtkclient` / SP Flash Tool):** Install **MediaTek VCOM / Preloader USB Driver**.
- **Phone Settings:** Enable **Developer Options → USB debugging** (and **OEM unlocking** before flashing).
