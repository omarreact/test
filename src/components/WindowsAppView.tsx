import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  HardDriveDownload,
  MonitorDown,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  DesktopDeviceRecord,
  DesktopToolsStatus,
  RebootTarget,
  SafeFlashPartition,
} from '../types/desktop';
import { getDesktopApi, WINDOWS_POWERSHELL_BUILD_SCRIPT } from '../services/desktopBridge';
import { triggerFileDownload } from '../utils/logExporter';

const SAFE_PARTITIONS: SafeFlashPartition[] = [
  'vbmeta',
  'vbmeta_system',
  'vbmeta_vendor',
  'system',
  'boot',
  'dtbo',
  'recovery',
];

export function WindowsAppView() {
  const api = getDesktopApi();
  const [tools, setTools] = useState<DesktopToolsStatus | null>(null);
  const [devices, setDevices] = useState<DesktopDeviceRecord[]>([]);
  const [selectedSerial, setSelectedSerial] = useState('');
  const [partition, setPartition] = useState<SafeFlashPartition>('vbmeta');
  const [disableVerity, setDisableVerity] = useState(true);
  const [imagePath, setImagePath] = useState('');
  const [busy, setBusy] = useState(false);
  const [outputLog, setOutputLog] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const refreshDesktop = async () => {
    if (!api) return;
    setBusy(true);
    try {
      const [status, list] = await Promise.all([api.getToolsStatus(), api.listDevices()]);
      setTools(status);
      setDevices(list);
      if (list.length > 0 && !selectedSerial) {
        setSelectedSerial(list[0].serial);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!api) return;
    void refreshDesktop();
    const unsub = api.onProgress((line) => {
      setOutputLog((prev) => `${prev}${line}`);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1600);
    } catch {
      // Ignore
    }
  };

  const handleReboot = async (target: RebootTarget) => {
    if (!api || !selectedSerial) return;
    setBusy(true);
    setOutputLog((prev) => `${prev}\n> adb -s ${selectedSerial} reboot ${target === 'system' ? '' : target}\n`);
    try {
      const res = await api.rebootDevice(selectedSerial, target);
      setOutputLog((prev) => `${prev}${res.stdout}${res.stderr}${res.error ? `Error: ${res.error}\n` : ''}\n`);
    } finally {
      setBusy(false);
    }
  };

  const handlePickImage = async () => {
    if (!api) return;
    const picked = await api.pickFile('Select Android Image or ROM ZIP', [
      { name: 'Android Images & ZIP', extensions: ['img', 'zip', 'bin'] },
    ]);
    if (picked) setImagePath(picked);
  };

  const handleFlash = async () => {
    if (!api || !selectedSerial || !imagePath) return;
    setBusy(true);
    setOutputLog((prev) => `${prev}\n> fastboot -s ${selectedSerial} flash ${partition} "${imagePath}"\n`);
    try {
      const res = await api.flashPartition({
        serial: selectedSerial,
        partition,
        imagePath,
        disableVerity: partition === 'vbmeta' ? disableVerity : false,
        disableVerification: partition === 'vbmeta' ? disableVerity : false,
      });
      setOutputLog((prev) => `${prev}${res.ok ? 'Flash completed.\n' : `Failed: ${res.error || res.stderr}\n`}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSideload = async () => {
    if (!api || !selectedSerial || !imagePath) return;
    setBusy(true);
    setOutputLog((prev) => `${prev}\n> adb -s ${selectedSerial} sideload "${imagePath}"\n`);
    try {
      const res = await api.sideloadZip(selectedSerial, imagePath);
      setOutputLog((prev) => `${prev}${res.ok ? 'Sideload completed.\n' : `Failed: ${res.error || res.stderr}\n`}`);
    } finally {
      setBusy(false);
    }
  };

  const handleWipeData = async () => {
    if (!api || !selectedSerial) return;
    setBusy(true);
    setOutputLog((prev) => `${prev}\n> fastboot -s ${selectedSerial} -w\n`);
    try {
      const res = await api.wipeUserData(selectedSerial);
      setOutputLog((prev) => `${prev}${res.ok ? 'Userdata wiped.\n' : `Failed: ${res.error || res.stderr}\n`}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-5 py-7 md:px-10 md:py-9">
      <div className="max-w-4xl mx-auto space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Windows Desktop App (.exe)
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Install LogBridge on Windows 10/11 to run real native <code className="font-mono text-xs">adb.exe</code> and{' '}
              <code className="font-mono text-xs">fastboot.exe</code> with full read & write accuracy—no browser USB limits.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                WINDOWS_POWERSHELL_BUILD_SCRIPT,
                'build-windows.ps1',
                'text/plain;charset=utf-8'
              )
            }
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download build-windows.ps1
          </button>
        </div>

        {api ? (
          <div className="space-y-6">
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                    Running as Installed Desktop App
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Native ADB: {tools?.adbAvailable ? tools.adbVersion || 'Ready' : 'Not found'} ·
                    Fastboot: {tools?.fastbootAvailable ? tools.fastbootVersion || 'Ready' : 'Not found'} ·
                    Python: {tools?.pythonAvailable ? 'Ready' : 'Missing'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshDesktop}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Refresh Devices
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="dt-serial" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Connected Device
                  </label>
                  <select
                    id="dt-serial"
                    value={selectedSerial}
                    onChange={(e) => setSelectedSerial(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {devices.length === 0 ? (
                      <option value="">No ADB or Fastboot devices found</option>
                    ) : (
                      devices.map((d) => (
                        <option key={`${d.transport}-${d.serial}`} value={d.serial}>
                          {d.serial} · {d.model || d.device || 'Android'} ({d.state})
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="dt-partition" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Safe Partition Target
                  </label>
                  <select
                    id="dt-partition"
                    value={partition}
                    onChange={(e) => setPartition(e.target.value as SafeFlashPartition)}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    {SAFE_PARTITIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePickImage}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {imagePath ? 'Change File' : 'Select .img / .zip'}
                </button>
                <span className="text-xs font-mono text-slate-500 truncate max-w-md">
                  {imagePath || 'No file selected'}
                </span>
              </div>

              {partition === 'vbmeta' && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={disableVerity}
                    onChange={(e) => setDisableVerity(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700"
                  />
                  Pass <code className="font-mono">--disable-verity --disable-verification</code> when flashing vbmeta
                </label>
              )}

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busy || !selectedSerial || !imagePath || !imagePath.toLowerCase().endsWith('.img')}
                  onClick={handleFlash}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-teal-700 text-white disabled:opacity-50"
                >
                  <HardDriveDownload className="w-3.5 h-3.5" />
                  Flash {partition}
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSerial || !imagePath || !imagePath.toLowerCase().endsWith('.zip')}
                  onClick={handleSideload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-50"
                >
                  Sideload ZIP
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSerial}
                  onClick={() => handleReboot('bootloader')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 disabled:opacity-50"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Bootloader
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSerial}
                  onClick={() => handleReboot('fastboot')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 disabled:opacity-50"
                >
                  FastbootD
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSerial}
                  onClick={() => handleReboot('recovery')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 disabled:opacity-50"
                >
                  Recovery
                </button>
                <button
                  type="button"
                  disabled={busy || !selectedSerial}
                  onClick={handleWipeData}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-red-300 text-red-700 dark:border-red-800 dark:text-red-400 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Wipe Data (-w)
                </button>
              </div>

              {outputLog && (
                <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed max-h-60 overflow-auto log-scroll">
                  {outputLog}
                </pre>
              )}
            </section>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                <MonitorDown className="w-5 h-5" />
              </div>
              <div className="space-y-1 text-sm">
                <h2 className="font-semibold text-slate-900 dark:text-slate-100">
                  Currently running in web browser mode
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  All Windows Electron files (<code className="font-mono">electron/main.ts</code>,{' '}
                  <code className="font-mono">electron/preload.ts</code>,{' '}
                  <code className="font-mono">electron-builder.yml</code>,{' '}
                  <code className="font-mono">build-windows.ps1</code>, and{' '}
                  <code className="font-mono">.github/workflows/build-windows.yml</code>) are already included in this project.
                  Package them into an installable Windows <code className="font-mono">.exe</code> using either method below to unlock
                  native <code className="font-mono">adb.exe</code>, <code className="font-mono">fastboot.exe</code>, sideload, and safe partition flashing.
                </p>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  Option 1 · Easiest (Cloud Build)
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  GitHub Actions Windows Installer
                </h3>
                <ol className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 space-y-1.5 list-decimal pl-4">
                  <li>Push this project to your GitHub repository.</li>
                  <li>Open <strong>Actions → Build Windows Installer (.exe)</strong> and click <strong>Run workflow</strong>.</li>
                  <li>It automatically bundles Google&apos;s official <code className="font-mono">adb.exe</code> &amp; <code className="font-mono">fastboot.exe</code>.</li>
                  <li>Download the finished <code className="font-mono">LogBridge-x64-nsis.exe</code> installer artifact and install it.</li>
                </ol>
              </section>

              <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Option 2 · Local PC Build
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Build on Windows 10 / 11 PowerShell
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Requires Node.js 22+ installed on your Windows PC. Run{' '}
                  <code className="font-mono">build-windows.ps1</code> from this project folder:
                </p>
                <div className="flex items-start justify-between gap-2 px-3 py-2.5 rounded-md bg-slate-950 text-slate-100">
                  <code className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words min-w-0 flex-1">
                    powershell -ExecutionPolicy Bypass -File build-windows.ps1
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText('powershell -ExecutionPolicy Bypass -File build-windows.ps1', 'ps')}
                    aria-label="Copy PowerShell build command"
                    className="p-1 text-slate-300 hover:text-white shrink-0"
                  >
                    {copiedKey === 'ps' ? <Check className="w-3.5 h-3.5 text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Downloads Google&apos;s Windows <code className="font-mono">platform-tools</code> and saves{' '}
                  <code className="font-mono">release/LogBridge-x64-nsis.exe</code> plus a portable executable.
                </p>
              </section>
            </div>

            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                Built-in Desktop Safety Protections
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <li>Strict partition allowlist blocks accidental <code className="font-mono">preloader</code> / <code className="font-mono">nvram</code> overwrites.</li>
                <li>Uses parameterized <code className="font-mono">execFile</code> / <code className="font-mono">spawn</code> calls with zero shell injection.</li>
                <li>Context-isolated Electron renderer with <code className="font-mono">nodeIntegration: false</code> and sandbox enabled.</li>
                <li>Includes official Google <code className="font-mono">platform-tools</code> bundled offline inside the installer.</li>
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
