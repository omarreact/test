import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Clipboard, ExternalLink, ShieldAlert, ShieldCheck, Smartphone, Usb } from 'lucide-react';
import type { ConnectionStatus, DeviceInfo } from '../types/logs';

interface LunarisViewProps {
  device: DeviceInfo | null;
  connectionStatus: ConnectionStatus;
  onConnectUsb: () => void;
}

const RELEASES = [
  {
    id: 'gapps',
    label: 'GApps',
    description: 'Google apps and services included.',
    size: '2.8 GB',
    filename: 'Lunaris-AOSP-sapphire-OFFICIAL-3.14-GMS-2026121415.zip',
    url: 'https://sourceforge.net/projects/ghosuto/files/sapphire/Lunaris-AOSP-sapphire-OFFICIAL-3.14-GMS-2026121415.zip/download',
    sha256: '41a6b7db5c2382d8e4254b08cf08b1bed9f9558ec3109cc22507d91e6c6edfa3',
  },
  {
    id: 'vanilla',
    label: 'Vanilla',
    description: 'ROM without bundled Google apps and services.',
    size: '2.0 GB',
    filename: 'Lunaris-AOSP-sapphire-OFFICIAL-3.14-VANILLA-2026121416.zip',
    url: 'https://sourceforge.net/projects/ghosuto/files/sapphire/vanilla/Lunaris-AOSP-sapphire-OFFICIAL-3.14-VANILLA-2026121416.zip/download',
    sha256: '3a55f60c7213487b4354fad95294465032cdd121b96e4efb6f9b359c5106aae0',
  },
] as const;

const CHECKLIST = [
  ['backup', 'Back up and verify all important data.', 'Bootloader unlocking normally wipes the phone. Include photos, WhatsApp, contacts, files and authenticator recovery codes.'],
  ['codename', 'Confirm the exact device codename.', 'The release announcement mentions sapphire and sapphiren, but both published ZIP filenames shown here say sapphire.'],
  ['bootloader', 'Check bootloader status without unlocking.', 'Use the read-only fastboot query below. Do not run any unlock command from this guide.'],
  ['firmware', 'Obtain maintainer-confirmed recovery and firmware instructions.', 'Do not guess recovery images, firmware packages, wipe options or the flash order.'],
  ['checksum', 'Verify the downloaded ZIP SHA-256.', 'The local file hash must exactly match the published value shown for that package.'],
  ['power', 'Charge the phone and prepare a reliable USB cable.', 'Avoid interrupting any maintainer-approved installation procedure.'],
] as const;

const ADB_COMMAND = 'adb shell getprop ro.product.device';
const FASTBOOT_COMMAND = 'adb reboot bootloader\nfastboot getvar unlocked\nfastboot reboot';

export function LunarisView({ device, connectionStatus, onConnectUsb }: LunarisViewProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('logbridge-lunaris-314-checklist');
      return saved ? JSON.parse(saved) as Record<string, boolean> : {};
    } catch { return {}; }
  });
  const [copied, setCopied] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    try { localStorage.setItem('logbridge-lunaris-314-checklist', JSON.stringify(checked)); } catch { /* browser storage optional */ }
  }, [checked]);

  const isLive = connectionStatus === 'connected' && Boolean(device) && !device?.isSample;
  const codename = useMemo(() => {
    if (!isLive || !device) return '';
    return (device.rawProps?.['ro.product.device'] || device.device || '').trim().toLowerCase();
  }, [device, isLive]);
  const completed = CHECKLIST.filter(([id]) => checked[id]).length;

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setNotice('Copied to clipboard.');
      window.setTimeout(() => setCopied((current) => current === key ? null : current), 1600);
    } catch {
      setNotice('Clipboard access was blocked. Select and copy the text manually.');
    }
    window.setTimeout(() => setNotice(''), 2800);
  };

  const hashCommand = (filename: string) => 'Get-FileHash " .\\' + filename + '" -Algorithm SHA256';

  return (
    <div className="h-full overflow-y-auto px-5 py-7 md:px-10 md:py-9">
      <div className="max-w-5xl mx-auto space-y-7 pb-8">
        <header className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400"><ShieldCheck className="w-4 h-4" /> Device-specific ROM guide</div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Lunaris AOSP 3.14</h1>
            <p className="text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-2xl">Redmi Note 13 4G / NFC — release information, device checks, downloads and a safety-first pre-install checklist.</p>
          </div>
          <a href="https://t.me/s/RedmiNote134GUpdates?before=1292" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap">Open release announcement <ExternalLink className="w-3.5 h-3.5" /></a>
        </header>

        <section className="rounded-xl border border-amber-300 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/25 p-4 md:p-5">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-100">Preparation guide only — no automatic flashing</h2>
              <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">LogBridge can read device properties and logs. It does not unlock the bootloader, install recovery or flash this ROM. The exact recovery, firmware, wipe and flash sequence must come from the maintainer for your confirmed device variant.</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center"><Smartphone className="w-5 h-5" /></div>
              <div><h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Connected device check</h2><p className="text-xs text-slate-500 dark:text-slate-400">Connect your phone to read its actual Android product codename over ADB.</p></div>
            </div>
            {!isLive && <button type="button" onClick={onConnectUsb} className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"><Usb className="w-3.5 h-3.5" /> Connect USB-C</button>}
          </div>
          {isLive && device ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3"><div className="text-[11px] text-slate-500 dark:text-slate-400">Detected model</div><div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{device.manufacturer} {device.model}</div></div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3"><div className="text-[11px] text-slate-500 dark:text-slate-400">Product codename</div><div className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">{codename || 'Not reported'}</div></div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3"><div className="text-[11px] text-slate-500 dark:text-slate-400">Android / build</div><div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{device.androidVersion} · {device.buildId}</div></div>
              {codename === 'sapphire' && <div className="sm:col-span-3 rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/25 px-3 py-2 text-xs text-teal-900 dark:text-teal-200">The reported codename matches the ZIP filename. Still verify the required firmware and installation guide with the maintainer before flashing.</div>}
              {codename === 'sapphiren' && <div className="sm:col-span-3 rounded-lg border border-amber-300 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/25 px-3 py-3 text-xs text-amber-950 dark:text-amber-100"><strong>Maintainer confirmation required:</strong> the release announcement lists sapphire and sapphiren, but both published ZIP filenames use sapphire. Do not flash until the maintainer confirms that this exact package supports sapphiren / NFC.</div>}
              {codename && codename !== 'sapphire' && codename !== 'sapphiren' && <div className="sm:col-span-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 px-3 py-2 text-xs text-red-900 dark:text-red-200">This device codename is not listed in the release announcement. Do not use these packages on this device.</div>}
            </div>
          ) : <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-400">No live ADB device is connected. Sample or imported device details are not treated as a compatibility check.</div>}
        </section>

        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2"><div><h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">3.14 release packages</h2><p className="text-xs text-slate-500 dark:text-slate-400">Release announcement date: 14 December 2026 · Published package names identify sapphire.</p></div><a href="https://sourceforge.net/projects/ghosuto/files/sapphire/" target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1">Browse release files <ExternalLink className="w-3 h-3" /></a></div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {RELEASES.map((release) => (
              <article key={release.id} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{release.label}</h3><p className="text-xs text-slate-500 dark:text-slate-400">{release.description}</p></div><span className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">{release.size}</span></div>
                <div className="rounded-md bg-slate-50 dark:bg-slate-950 p-3 space-y-1"><div className="text-[11px] text-slate-500 dark:text-slate-400">Filename</div><code className="block text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 break-all">{release.filename}</code></div>
                <div><div className="text-[11px] text-slate-500 dark:text-slate-400">SHA-256</div><code className="block mt-1 text-[11px] leading-relaxed font-mono text-slate-700 dark:text-slate-300 break-all">{release.sha256}</code></div>
                <div className="flex flex-wrap gap-2">
                  <a href={release.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-medium">Download {release.label} <ExternalLink className="w-3.5 h-3.5" /></a>
                  <button type="button" onClick={() => void copyText(release.sha256, release.id + '-hash')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">{copied === release.id + '-hash' ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}{copied === release.id + '-hash' ? 'Copied' : 'Copy SHA-256'}</button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-4">
          <div><h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Verify package integrity on Windows</h2><p className="text-xs text-slate-500 dark:text-slate-400">Open PowerShell in the downloaded ZIP folder and compare the output with the published SHA-256.</p></div>
          {RELEASES.map((release) => {
            const command = 'Get-FileHash ".\\' + release.filename + '" -Algorithm SHA256';
            return <div key={release.id} className="space-y-2"><div className="text-xs font-medium text-slate-700 dark:text-slate-300">{release.label} package</div><div className="flex flex-col sm:flex-row gap-2"><code className="flex-1 rounded-md bg-slate-950 text-slate-100 p-3 text-[11px] leading-relaxed overflow-x-auto">{command}</code><button type="button" onClick={() => void copyText(command, release.id + '-command')} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">{copied === release.id + '-command' ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />} Copy command</button></div></div>;
          })}
        </section>

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-4">
          <div><h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Read-only device checks</h2><p className="text-xs text-slate-500 dark:text-slate-400">These commands inspect the phone. They do not unlock it or flash any partition.</p></div>
          <div className="space-y-2"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-700 dark:text-slate-300">Read product codename</span><button type="button" onClick={() => void copyText(ADB_COMMAND, 'adb')} className="text-xs text-teal-700 dark:text-teal-400 hover:underline">{copied === 'adb' ? 'Copied' : 'Copy'}</button></div><code className="block rounded-md bg-slate-950 text-slate-100 p-3 text-xs overflow-x-auto">{ADB_COMMAND}</code></div>
          <div className="space-y-2"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-700 dark:text-slate-300">Check bootloader status (read-only)</span><button type="button" onClick={() => void copyText(FASTBOOT_COMMAND, 'fastboot')} className="text-xs text-teal-700 dark:text-teal-400 hover:underline">{copied === 'fastboot' ? 'Copied' : 'Copy'}</button></div><code className="block whitespace-pre rounded-md bg-slate-950 text-slate-100 p-3 text-xs overflow-x-auto">{FASTBOOT_COMMAND}</code><p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">The first command restarts the phone into bootloader mode. The query is read-only; the last command returns to Android. This does not unlock the bootloader.</p></div>
        </section>

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"><div><h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Pre-install safety checklist</h2><p className="text-xs text-slate-500 dark:text-slate-400">{completed} of {CHECKLIST.length} items completed · saved in this browser.</p></div><div className="w-full sm:w-36 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"><div className="h-full bg-teal-600 transition-all" style={{ width: (completed / CHECKLIST.length) * 100 + '%' }} /></div></div>
          <div className="space-y-3">{CHECKLIST.map(([id, title, detail]) => <label key={id} className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={Boolean(checked[id])} onChange={(event) => setChecked((prev) => ({ ...prev, [id]: event.target.checked }))} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600" /><span className="min-w-0 space-y-0.5"><span className={'block text-sm font-medium ' + (checked[id] ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-slate-100')}>{title}</span><span className="block text-xs leading-relaxed text-slate-500 dark:text-slate-400">{detail}</span></span></label>)}</div>
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /><span>Bootloader unlocking normally erases user data. A custom ROM or unlocked bootloader can affect Google Play Integrity, Wallet and banking applications. GApps does not guarantee banking-app compatibility.</span></div>
        </section>

        <section className="rounded-xl bg-slate-900 dark:bg-slate-950 text-white p-5 md:p-6 space-y-3">
          <h2 className="text-base font-semibold">Release notes & community</h2>
          <p className="text-xs text-slate-300 leading-relaxed">The device release announcement lists Redmi Note 13 4G / NFC (sapphire / sapphiren), GApps and Vanilla variants, and a 14 December 2026 release. Confirm the package and installation steps with the maintainer—especially for NFC devices.</p>
          <div className="flex flex-wrap gap-3 text-xs">
            <a className="text-teal-300 hover:text-teal-200 inline-flex items-center gap-1" href="https://t.me/s/RedmiNote134GUpdates?before=1292" target="_blank" rel="noopener noreferrer">Device release channel <ExternalLink className="w-3 h-3" /></a>
            <a className="text-teal-300 hover:text-teal-200 inline-flex items-center gap-1" href="https://t.me/lunaris_hub" target="_blank" rel="noopener noreferrer">Lunaris community <ExternalLink className="w-3 h-3" /></a>
            <a className="text-teal-300 hover:text-teal-200 inline-flex items-center gap-1" href="https://github.com/Lunaris-AOSP/changelogs" target="_blank" rel="noopener noreferrer">Project changelogs <ExternalLink className="w-3 h-3" /></a>
            <a className="text-teal-300 hover:text-teal-200 inline-flex items-center gap-1" href="https://raw.githubusercontent.com/Lunaris-AOSP/OTA/refs/heads/16.2/changelogs/sapphire.txt" target="_blank" rel="noopener noreferrer">Device changelog <ExternalLink className="w-3 h-3" /></a>
          </div>
        </section>

        {notice && <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-lg">{notice}</div>}
      </div>
    </div>
  );
}
