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
Set-Location -Path $PSScriptRoot

function Invoke-NativeCommand {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(ValueFromRemainingArguments = $true)][string[]]$ArgumentList
  )

  & $FilePath @ArgumentList
  if ($null -ne $LASTEXITCODE -and $LASTEXITCODE -ne 0) {
    throw "$FilePath $($ArgumentList -join ' ') failed with exit code $LASTEXITCODE"
  }
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js 22+ is required. Install it from https://nodejs.org and re-run this script."
}

$nodeMajor = [int](node -p "process.versions.node.split('.')[0]")
if ($LASTEXITCODE -ne 0) {
  throw "Unable to read the installed Node.js version."
}
if ($nodeMajor -lt 22) {
  throw "Node.js 22+ is required. Found Node.js $(node -v)."
}

Write-Host "==> Installing project dependencies..." -ForegroundColor Cyan
if (Test-Path (Join-Path $PSScriptRoot "package-lock.json")) {
  Invoke-NativeCommand npm ci --no-audit --no-fund
} else {
  Invoke-NativeCommand npm install --no-audit --no-fund
}

Write-Host "==> Downloading official Google Android platform-tools (adb.exe & fastboot.exe)..." -ForegroundColor Cyan
Invoke-NativeCommand node scripts/download-platform-tools.mjs

$adbPath = Join-Path $PSScriptRoot "build-resources\platform-tools\adb.exe"
$fastbootPath = Join-Path $PSScriptRoot "build-resources\platform-tools\fastboot.exe"
if (-not (Test-Path $adbPath) -or -not (Test-Path $fastbootPath)) {
  throw "platform-tools download did not produce adb.exe and fastboot.exe."
}

Write-Host "==> Building web UI for Electron..." -ForegroundColor Cyan
$env:ELECTRON_BUILD = "true"
Invoke-NativeCommand npm run build

Write-Host "==> Compiling Electron main & preload scripts..." -ForegroundColor Cyan
Invoke-NativeCommand npm run build:electron

Write-Host "==> Packaging Windows NSIS installer & Portable .exe..." -ForegroundColor Cyan
Invoke-NativeCommand npx electron-builder --win --x64 --config electron-builder.yml

$releaseDir = Join-Path $PSScriptRoot "release"
$installers = @(Get-ChildItem -Path $releaseDir -Filter *.exe -ErrorAction SilentlyContinue)
if ($installers.Count -eq 0) {
  throw "Build finished without producing any .exe files in release\."
}

Write-Host "==> Done! Check the release\ folder for LogBridge .exe installers." -ForegroundColor Green
$installers | ForEach-Object { Write-Host "    $($_.FullName)" -ForegroundColor Green }
`;
