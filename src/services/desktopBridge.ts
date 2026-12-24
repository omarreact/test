import type { LogBridgeDesktopApi } from '../types/desktop';

export function getDesktopApi(): LogBridgeDesktopApi | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as Window & { logbridgeDesktop?: LogBridgeDesktopApi }).logbridgeDesktop;
  return candidate && candidate.isDesktop === true ? candidate : null;
}

export function isRunningInDesktopApp(): boolean {
  return getDesktopApi() !== null;
}

export const WINDOWS_POWERSHELL_BUILD_SCRIPT = `# LogBridge — Local Windows Desktop Installer Build Script
# Requirements: Node.js 22+ and internet connection once to fetch official platform-tools
$ErrorActionPreference = "Stop"

Write-Host "==> Installing project dependencies..." -ForegroundColor Cyan
npm install

Write-Host "==> Installing Electron & electron-builder..." -ForegroundColor Cyan
npm install -D electron electron-builder @types/electron

Write-Host "==> Downloading official Google Android platform-tools (adb.exe & fastboot.exe)..." -ForegroundColor Cyan
node scripts/download-platform-tools.mjs

Write-Host "==> Building web UI for Electron..." -ForegroundColor Cyan
$env:ELECTRON_BUILD = "true"
npm run build

Write-Host "==> Compiling Electron main & preload scripts..." -ForegroundColor Cyan
npx tsc -p electron/tsconfig.json

Write-Host "==> Packaging Windows NSIS installer & Portable .exe..." -ForegroundColor Cyan
npx electron-builder --win --x64 --config electron-builder.yml

Write-Host "==> Done! Check the release\\ folder for LogBridge .exe installers." -ForegroundColor Green
`;
