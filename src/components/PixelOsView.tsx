import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  RotateCcw,
  ScrollText,
} from 'lucide-react';
import {
  buildAllInOneBundleScript,
  evaluateReadiness,
  generatePixelOsFiles,
  INNOVA_10_SOURCES,
  INNOVA_10_SPECS,
  loadPixelOsState,
  PIXELOS_CHECKLIST,
  savePixelOsChecklist,
  savePixelOsConfig,
  type BuildVariant,
  type HardwareRevision,
  type HostMachineConfig,
  type HostOs,
  type InstallStrategy,
  type PixelOsBranch,
} from '../utils/pixelosEnv';
import { triggerFileDownload } from '../utils/logExporter';
import type { ParsedAiBlueprint } from '../utils/deviceAdvisor';

interface PixelOsViewProps {
  onOpenLogs: () => void;
  connectedBlueprint?: ParsedAiBlueprint | null;
  onClearBlueprint?: () => void;
  onOpenGuide?: () => void;
}

type TabId = 'overview' | 'configure' | 'scripts' | 'checklist';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview & Sources' },
  { id: 'configure', label: 'Configure Host' },
  { id: 'scripts', label: 'Generated Scripts' },
  { id: 'checklist', label: 'Checklist' },
];

const STATUS_STYLES = {
  pass: 'text-teal-700 dark:text-teal-400',
  warn: 'text-amber-700 dark:text-amber-400',
  fail: 'text-red-600 dark:text-red-400',
};

const STATUS_LABELS = {
  pass: 'Ready',
  warn: 'Caution',
  fail: 'Insufficient',
};

export function PixelOsView({
  onOpenLogs,
  connectedBlueprint = null,
  onClearBlueprint,
  onOpenGuide,
}: PixelOsViewProps) {
  const [initial] = useState(() => loadPixelOsState());
  const [config, setConfig] = useState<HostMachineConfig>(() => ({
    ...initial.config,
    ...(connectedBlueprint?.branch ? { branch: connectedBlueprint.branch } : {}),
  }));
  const [checkedIds, setCheckedIds] = useState<string[]>(initial.checkedIds);
  const [activeTab, setActiveTab] = useState<TabId>(connectedBlueprint ? 'scripts' : 'overview');
  const [selectedFileId, setSelectedFileId] = useState<string>(connectedBlueprint?.customScript ? 'ai-script' : 'setup');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    savePixelOsConfig(config);
  }, [config]);

  useEffect(() => {
    if (connectedBlueprint?.branch) {
      setConfig((prev) => ({ ...prev, branch: connectedBlueprint.branch! }));
    }
    if (connectedBlueprint?.customScript) {
      setActiveTab('scripts');
      setSelectedFileId('ai-script');
    }
  }, [connectedBlueprint]);

  useEffect(() => {
    savePixelOsChecklist(checkedIds);
  }, [checkedIds]);

  const readiness = useMemo(() => evaluateReadiness(config), [config]);
  const files = useMemo(() => {
    const base = generatePixelOsFiles(config);
    if (!connectedBlueprint) return base;
    const extras = [];
    if (connectedBlueprint.customScript) {
      extras.push({
        id: 'ai-script',
        filename: '00-ai-custom-plan.sh',
        label: 'AI Build Script',
        description: connectedBlueprint.notes || 'Imported from your AI assistant response.',
        language: 'bash' as const,
        content: connectedBlueprint.customScript,
      });
    }
    if (connectedBlueprint.deviceRepo || connectedBlueprint.vendorRepo || connectedBlueprint.kernelRepo) {
      const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Connected from AI Blueprint (${connectedBlueprint.codename || 'custom'}) -->\n<manifest>\n${connectedBlueprint.deviceRepo ? `  <project path="device/custom/${connectedBlueprint.codename || 'device'}" name="${connectedBlueprint.deviceRepo.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '')}" remote="github" revision="${connectedBlueprint.branch || config.branch}" />\n` : ''}${connectedBlueprint.vendorRepo ? `  <project path="vendor/custom/${connectedBlueprint.codename || 'device'}" name="${connectedBlueprint.vendorRepo.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '')}" remote="github" revision="${connectedBlueprint.branch || config.branch}" />\n` : ''}${connectedBlueprint.kernelRepo ? `  <project path="kernel/custom/${connectedBlueprint.codename || 'device'}" name="${connectedBlueprint.kernelRepo.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '')}" remote="github" revision="${connectedBlueprint.branch || config.branch}" />\n` : ''}</manifest>\n`;
      extras.push({
        id: 'ai-manifest',
        filename: 'ai-roomservice.xml',
        label: 'AI Manifest',
        description: 'Repository entries extracted from your pasted AI response.',
        language: 'xml' as const,
        content: manifestXml,
      });
    }
    return [...extras, ...base];
  }, [config, connectedBlueprint]);
  const selectedFile = files.find((f) => f.id === selectedFileId) ?? files[0];

  const completedCount = checkedIds.length;
  const totalChecklist = PIXELOS_CHECKLIST.length;
  const progressPct = Math.round((completedCount / totalChecklist) * 100);

  const updateConfig = (patch: Partial<HostMachineConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((c) => (c === key ? null : c)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadBundle = () => {
    const script = buildAllInOneBundleScript(files, config.workDir);
    triggerFileDownload(
      script,
      `setup-innova10-pixelos-${config.hwRevision.toLowerCase()}.sh`,
      'text/x-shellscript;charset=utf-8'
    );
  };

  const handleDownloadSingleFile = (filename: string, content: string) => {
    triggerFileDownload(content, filename, 'text/plain;charset=utf-8');
  };

  const phases = Array.from(new Set(PIXELOS_CHECKLIST.map((item) => item.phase)));

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              PixelOS Environment — {INNOVA_10_SPECS.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {INNOVA_10_SPECS.codename}
              <span aria-hidden="true"> · </span>
              {INNOVA_10_SPECS.soc}
              <span aria-hidden="true"> · </span>
              {INNOVA_10_SPECS.stockOs} stock
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Full Devkit (.sh)
          </button>
        </div>

        {connectedBlueprint && (
          <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-teal-900 dark:text-teal-100">
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold">{connectedBlueprint.summary}</div>
              {connectedBlueprint.notes && (
                <p className="opacity-90 leading-relaxed">{connectedBlueprint.notes}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="px-2.5 py-1 rounded border border-teal-300 dark:border-teal-800 hover:bg-teal-100/70 dark:hover:bg-teal-900/40 font-medium whitespace-nowrap"
                >
                  Back to Guide
                </button>
              )}
              {onClearBlueprint && (
                <button
                  type="button"
                  onClick={onClearBlueprint}
                  className="px-2.5 py-1 rounded hover:bg-teal-100/70 dark:hover:bg-teal-900/40 whitespace-nowrap"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        )}

        <div
          role="tablist"
          aria-label="PixelOS environment sections"
          className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-teal-700 dark:border-teal-400 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
                {tab.id === 'checklist' && (
                  <span className="ml-1.5 text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {completedCount}/{totalChecklist}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1 text-xs leading-relaxed text-amber-900 dark:text-amber-100 break-words">
                <div className="font-semibold text-sm">Important compatibility notes before you start</div>
                <p>
                  The Symphony Innova 10 uses a <strong>MediaTek MT6765 (Helio G35/G37)</strong> chipset with{' '}
                  <strong>HW1 and HW2</strong> firmware revisions—there is <strong>no official PixelOS build</strong> yet,
                  and the linked GitHub repo (<code className="font-mono break-all">twrpdtgen/android_device_symphony_innova10</code>)
                  is an auto-generated <strong>TWRP recovery tree only</strong>, not a full ROM device tree.
                  Always back up <code className="font-mono">nvram</code>, <code className="font-mono">nvdata</code>,{' '}
                  <code className="font-mono">boot</code>, and <code className="font-mono">vbmeta</code> with{' '}
                  <code className="font-mono">mtkclient</code> before unlocking your bootloader.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    Recommended first step
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Path A: Project Treble ARM64 GSI
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Test a Pixel-style Android GSI over fastbootd without needing 300+ GB SSD, 32–64 GB RAM,
                    or writing a brand-new MT6765 vendor tree from scratch.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateConfig({ strategy: 'gsi' });
                    setActiveTab('configure');
                  }}
                  className="self-start px-3.5 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Configure GSI Workflow
                </button>
              </section>

              <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Maintainer workflow
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Path B: Build PixelOS from Source
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Set up a full Ubuntu build environment, sync <code className="font-mono text-xs">PixelOS-AOSP</code>,
                    adapt the TWRP tree with stock vendor blobs, and compile <code className="font-mono text-xs">custom_innova10</code>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateConfig({ strategy: 'source' });
                    setActiveTab('configure');
                  }}
                  className="self-start px-3.5 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Configure Source Build
                </button>
              </section>
            </div>

            <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Verified Hardware Profile
                </h2>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100 dark:bg-slate-800">
                {[
                  { label: 'Device / Codename', value: `${INNOVA_10_SPECS.name} (${INNOVA_10_SPECS.codename})` },
                  { label: 'Chipset / SoC', value: INNOVA_10_SPECS.soc },
                  { label: 'CPU / GPU', value: `${INNOVA_10_SPECS.cpu} · ${INNOVA_10_SPECS.gpu}` },
                  { label: 'Display', value: INNOVA_10_SPECS.display },
                  { label: 'Memory & Storage', value: INNOVA_10_SPECS.memory },
                  { label: 'Battery & Port', value: INNOVA_10_SPECS.battery },
                  { label: 'Stock OS & Arch', value: `${INNOVA_10_SPECS.stockOs} · ${INNOVA_10_SPECS.architecture}` },
                  { label: 'Scatter File', value: INNOVA_10_SPECS.scatterFile, mono: true },
                  { label: 'Recovery Flash Tool', value: INNOVA_10_SPECS.flashTool },
                ].map((spec) => (
                  <div key={spec.label} className="bg-white dark:bg-slate-900 p-4">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">{spec.label}</dt>
                    <dd
                      className={`mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 ${
                        spec.mono ? 'font-mono text-xs tabular-nums' : ''
                      }`}
                    >
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Referenced Online Sources
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {INNOVA_10_SOURCES.map((src) => (
                  <div
                    key={src.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2"
                  >
                    <div className="space-y-0.5 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
                        >
                          {src.title}
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{src.role}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {src.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'configure' && (
          <div className="space-y-6">
            <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Target & Host PC Settings
                </h2>
                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
                  {([
                    { id: 'gsi', label: 'GSI First' },
                    { id: 'source', label: 'Full Source Build' },
                  ] as { id: InstallStrategy; label: string }[]).map((opt, idx) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={config.strategy === opt.id}
                      onClick={() => updateConfig({ strategy: opt.id })}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                        idx > 0 ? 'border-l border-slate-200 dark:border-slate-700' : ''
                      } ${
                        config.strategy === opt.id
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="px-os" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Host OS
                  </label>
                  <select
                    id="px-os"
                    value={config.os}
                    onChange={(e) => updateConfig({ os: e.target.value as HostOs })}
                    className="w-full px-2.5 py-2 rounded-md text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="ubuntu-24">Ubuntu 24.04 LTS</option>
                    <option value="ubuntu-22">Ubuntu 22.04 LTS</option>
                    <option value="wsl2">Windows 11 WSL2 (Ubuntu)</option>
                    <option value="arch">Arch Linux</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-hw" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Hardware Revision
                  </label>
                  <select
                    id="px-hw"
                    value={config.hwRevision}
                    onChange={(e) => updateConfig({ hwRevision: e.target.value as HardwareRevision })}
                    className="w-full px-2.5 py-2 rounded-md text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="HW1">HW1 (verify in About phone)</option>
                    <option value="HW2">HW2 (verify in About phone)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-branch" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    PixelOS Manifest Branch
                  </label>
                  <select
                    id="px-branch"
                    value={config.branch}
                    onChange={(e) => updateConfig({ branch: e.target.value as PixelOsBranch })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="seventeen-qpr2">seventeen-qpr2</option>
                    <option value="sixteen">sixteen</option>
                    <option value="fifteen">fifteen</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-variant" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Build Variant
                  </label>
                  <select
                    id="px-variant"
                    value={config.buildVariant}
                    onChange={(e) => updateConfig({ buildVariant: e.target.value as BuildVariant })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="userdebug">userdebug (recommended for bring-up)</option>
                    <option value="user">user (release)</option>
                    <option value="eng">eng (full debug)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-workdir" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Workspace Directory
                  </label>
                  <input
                    id="px-workdir"
                    type="text"
                    value={config.workDir}
                    onChange={(e) => updateConfig({ workDir: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-ccache" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    ccache Size (GB)
                  </label>
                  <input
                    id="px-ccache"
                    type="number"
                    min={10}
                    max={250}
                    value={config.ccacheGb}
                    onChange={(e) => updateConfig({ ccacheGb: Number(e.target.value) || 50 })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-ram" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    PC RAM (GB)
                  </label>
                  <input
                    id="px-ram"
                    type="number"
                    min={4}
                    max={512}
                    value={config.ramGb}
                    onChange={(e) => updateConfig({ ramGb: Number(e.target.value) || 16 })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-disk" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Free SSD Space (GB)
                  </label>
                  <input
                    id="px-disk"
                    type="number"
                    min={10}
                    max={4000}
                    value={config.diskGb}
                    onChange={(e) => updateConfig({ diskGb: Number(e.target.value) || 100 })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="px-cpu" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    CPU Threads
                  </label>
                  <input
                    id="px-cpu"
                    type="number"
                    min={1}
                    max={128}
                    value={config.cpuCores}
                    onChange={(e) => updateConfig({ cpuCores: Number(e.target.value) || 4 })}
                    className="w-full px-2.5 py-2 rounded-md text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {config.os === 'ubuntu-24' && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.enableAppArmorFix}
                    onChange={(e) => updateConfig({ enableAppArmorFix: e.target.checked })}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  Include Ubuntu 24.04 AppArmor fix (<code className="font-mono">kernel.apparmor_restrict_unprivileged_userns=0</code>)
                </label>
              )}
            </section>

            <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Machine Readiness Assessment
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Recommended: -j{readiness.recommendedJobs} · Swap {readiness.recommendedSwapGb} GB
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {readiness.checks.map((chk) => (
                  <div key={chk.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {chk.label}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{chk.detail}</p>
                    </div>
                    <span className={`text-xs font-semibold whitespace-nowrap ${STATUS_STYLES[chk.status]}`}>
                      {STATUS_LABELS[chk.status]}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTab('scripts')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Inspect Generated Scripts
              </button>
            </div>
          </div>
        )}

        {activeTab === 'scripts' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {files.map((file) => {
                const active = file.id === selectedFile.id;
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => setSelectedFileId(file.id)}
                    className={`w-full text-left px-3.5 py-3 transition-colors ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-semibold">{file.label}</div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {file.filename}
                    </div>
                  </button>
                );
              })}
            </div>

            <section className="lg:col-span-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
                    {selectedFile.filename}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedFile.description}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(selectedFile.content, selectedFile.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {copiedId === selectedFile.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadSingleFile(selectedFile.filename, selectedFile.content)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
              <pre className="p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[560px] log-scroll">
                {selectedFile.content}
              </pre>
            </section>
          </div>
        )}

        {activeTab === 'checklist' && (
          <div className="space-y-6">
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Porting & Flashing Progress
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {completedCount} of {totalChecklist} steps completed ({progressPct}%) · Saved locally in this browser
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenLogs}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ScrollText className="w-3.5 h-3.5" />
                    Open Logcat Debugger
                  </button>
                  {completedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setCheckedIds([])}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  )}
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {phases.map((phase) => (
              <section key={phase} className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1">
                  {phase}
                </h3>
                <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {PIXELOS_CHECKLIST.filter((item) => item.phase === phase).map((item) => {
                    const checked = checkedIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-3 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheck(item.id)}
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                        <div className="space-y-0.5 flex-1">
                          <div className={`text-sm font-medium flex items-center gap-1.5 ${checked ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'}`}>
                            {checked && <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />}
                            <span>{item.title}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
