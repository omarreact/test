import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FileUp,
  Layers,
  ScrollText,
  Smartphone,
  Sparkles,
  Usb,
} from 'lucide-react';
import type { ConnectionStatus, DeviceInfo, WebUsbEnvironment } from '../types/logs';
import {
  assessDeviceForPixelOs,
  generateAiPortingPrompt,
  parseAiBlueprint,
  type ParsedAiBlueprint,
} from '../utils/deviceAdvisor';
import { FlowDiagram, type FlowStep } from './FlowDiagram';

interface GuideViewProps {
  device: DeviceInfo | null;
  connectionStatus: ConnectionStatus;
  usbEnv: WebUsbEnvironment;
  errorMessage: string | null;
  hasLogs: boolean;
  pairedDeviceCount: number;
  connectedBlueprint: ParsedAiBlueprint | null;
  onConnectUsb: () => void;
  onTriggerImport: () => void;
  onSelectPresetDevice: (preset: 'innova10' | 'pixel8pro') => void;
  onOpenPixelOs: () => void;
  onOpenLunaris: () => void;
  onOpenLogs: () => void;
  onApplyAiBlueprint: (blueprint: ParsedAiBlueprint) => void;
}

export function GuideView({
  device,
  connectionStatus,
  usbEnv,
  errorMessage,
  hasLogs,
  pairedDeviceCount,
  connectedBlueprint,
  onConnectUsb,
  onTriggerImport,
  onSelectPresetDevice,
  onOpenPixelOs,
  onOpenLunaris,
  onOpenLogs,
  onApplyAiBlueprint,
}: GuideViewProps) {
  const [promptCopied, setPromptCopied] = useState(false);
  const [aiPasteText, setAiPasteText] = useState('');
  const [aiParseError, setAiParseError] = useState<string | null>(null);
  const [showPromptBox, setShowPromptBox] = useState(false);

  const isConnected = connectionStatus === 'connected';
  const isConnecting =
    connectionStatus === 'requesting' ||
    connectionStatus === 'connecting' ||
    connectionStatus === 'authorizing';

  const assessment = useMemo(
    () => (device ? assessDeviceForPixelOs(device) : null),
    [device]
  );

  const aiPrompt = useMemo(
    () => (device && assessment ? generateAiPortingPrompt(device, assessment) : ''),
    [device, assessment]
  );

  const steps: FlowStep[] = useMemo(() => {
    const hasDevice = Boolean(device);
    const hasPlan = Boolean(connectedBlueprint) || assessment?.supportTier === 'official';
    return [
      {
        id: 'connect',
        label: 'Connect',
        hint: isConnected ? 'USB-C live' : hasDevice ? 'Detected' : 'Plug in phone',
        status: hasDevice ? 'done' : 'current',
        onClick: onConnectUsb,
      },
      {
        id: 'check',
        label: 'Check Phone',
        hint: assessment ? assessment.codename : 'Auto-detect',
        status: hasDevice ? 'done' : 'upcoming',
        onClick: () => {},
      },
      {
        id: 'plan',
        label: 'Best Path',
        hint: assessment
          ? assessment.supportTier === 'official'
            ? 'Official ROM'
            : 'GSI or AI port'
          : 'Suggested',
        status: hasPlan ? 'done' : hasDevice ? 'current' : 'upcoming',
        onClick: onOpenPixelOs,
      },
      {
        id: 'build',
        label: 'Build Kit',
        hint: connectedBlueprint ? 'AI plan ready' : 'Download scripts',
        status: connectedBlueprint ? 'done' : hasPlan ? 'current' : 'upcoming',
        onClick: onOpenPixelOs,
      },
      {
        id: 'verify',
        label: 'Check Logs',
        hint: hasLogs ? 'Logs loaded' : 'Verify boot',
        status: hasLogs ? 'done' : 'upcoming',
        onClick: onOpenLogs,
      },
    ];
  }, [device, isConnected, assessment, connectedBlueprint, hasLogs, onConnectUsb, onOpenPixelOs, onOpenLogs]);

  const handleCopyPrompt = async () => {
    if (!aiPrompt) return;
    try {
      await navigator.clipboard.writeText(aiPrompt);
      setPromptCopied(true);
      setShowPromptBox(true);
      window.setTimeout(() => setPromptCopied(false), 1800);
    } catch {
      setShowPromptBox(true);
    }
  };

  const handleImportAiReply = () => {
    const result = parseAiBlueprint(aiPasteText);
    if (result.error || !result.blueprint) {
      setAiParseError(result.error);
      return;
    }
    setAiParseError(null);
    onApplyAiBlueprint(result.blueprint);
    setAiPasteText('');
  };

  return (
    <div className="h-full overflow-y-auto px-5 py-7 md:px-10 md:py-9">
      <div className="max-w-4xl mx-auto space-y-7">
        <div className="space-y-2 max-w-2xl">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Read Android logs & explore ROM installation guides
          </h1>
          <p className="text-sm md:text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Connect your Android phone to inspect its device properties, read system logs, and open
            the right preparation guide. LogBridge now includes a dedicated Lunaris AOSP 3.14 guide
            for the Redmi Note 13 4G / NFC alongside the existing PixelOS tools.
          </p>
        </div>

        <FlowDiagram steps={steps} />

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <Layers className="w-3.5 h-3.5" />
              Redmi Note 13 4G / NFC
            </div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lunaris AOSP 3.14 installation guide</h2>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-2xl">
              View GApps and Vanilla packages, read your live device codename, verify SHA-256 hashes and complete a safety checklist before any installation.
            </p>
          </div>
          <button type="button" onClick={onOpenLunaris} className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap">
            Open Lunaris guide <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 text-xs leading-relaxed text-red-800 dark:text-red-200 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {device
                    ? `Detected: ${assessment?.deviceLabel}`
                    : 'Waiting for your Android phone'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {device
                    ? `${assessment?.chipLabel} · Android ${device.androidVersion} · Codename ${assessment?.codename}${device.isSample ? ' (Preview example)' : ''}`
                    : pairedDeviceCount > 0
                      ? `Found ${pairedDeviceCount} paired USB device(s). Tap Connect Phone to read it automatically.`
                      : !usbEnv.supported
                        ? usbEnv.reason
                        : usbEnv.inIframe
                          ? 'Open this page in a standalone Chrome or Edge tab for automatic USB-C detection.'
                          : 'Already-paired phones connect automatically when plugged in. First time needs one click below.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onConnectUsb}
                disabled={isConnecting}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-60 whitespace-nowrap"
              >
                <Usb className="w-3.5 h-3.5" />
                {isConnecting ? 'Connecting...' : isConnected ? 'Reconnect Phone' : 'Connect Phone'}
              </button>
              <button
                type="button"
                onClick={onTriggerImport}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <FileUp className="w-3.5 h-3.5" />
                Import Log
              </button>
            </div>
          </div>

          {!device && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Preview with an example phone:</span>
              <button
                type="button"
                onClick={() => onSelectPresetDevice('innova10')}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
              >
                Symphony Innova 10 (Needs custom build)
              </button>
              <button
                type="button"
                onClick={() => onSelectPresetDevice('pixel8pro')}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
              >
                Google Pixel 8 Pro (Official PixelOS)
              </button>
            </div>
          )}
        </section>

        {assessment && (
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
            <div className="space-y-1.5">
              <div
                className={`text-xs font-semibold ${
                  assessment.supportTier === 'official'
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {assessment.supportTier === 'official'
                  ? 'Best match: Official PixelOS available'
                  : assessment.supportTier === 'gsi-recommended'
                    ? 'No official build found — best options suggested below'
                    : 'No official build found — custom build required'}
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                {assessment.bestOptionTitle}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {assessment.plainSummary}
              </p>
            </div>

            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {assessment.bestOptionSteps.map((step, i) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="mt-0.5 w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {assessment.officialUrl && (
                <a
                  href={assessment.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white"
                >
                  Open PixelOS Download
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={onOpenPixelOs}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                <Layers className="w-3.5 h-3.5" />
                Open PixelOS Builder
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenLogs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ScrollText className="w-3.5 h-3.5" />
                View Phone Logs
              </button>
            </div>
          </section>
        )}

        {assessment && assessment.needsAiPrompt && (
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 md:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
                  <Sparkles className="w-3.5 h-3.5" />
                  No PixelOS build yet? Let any AI create it
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Copy prompt → ask any AI → paste answer back here
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  The prompt includes your exact phone specs ({assessment.deviceLabel}, {assessment.chipLabel})
                  so the AI returns a ready-to-import build blueprint.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap"
                >
                  {promptCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Prompt Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy AI Prompt
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPromptBox((prev) => !prev)}
                  className="px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  {showPromptBox ? 'Hide Prompt' : 'Preview'}
                </button>
              </div>
            </div>

            {showPromptBox && (
              <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11.5px] leading-relaxed overflow-x-auto max-h-60 log-scroll">
                {aiPrompt}
              </pre>
            )}

            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <label
                htmlFor="ai-blueprint-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Paste the AI response here (JSON block or bash script) to connect it with PixelOS Builder
              </label>
              <textarea
                id="ai-blueprint-input"
                rows={4}
                value={aiPasteText}
                onChange={(e) => {
                  setAiPasteText(e.target.value);
                  if (aiParseError) setAiParseError(null);
                }}
                placeholder='Paste the AI reply containing ```json { "codename": "...", "branch": "...", "deviceRepo": "..." } ```'
                className="w-full p-3 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              {aiParseError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {aiParseError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {connectedBlueprint
                    ? `Active: ${connectedBlueprint.summary}`
                    : 'Works with ChatGPT, Gemini, Claude, or any coding AI.'}
                </span>
                <button
                  type="button"
                  onClick={handleImportAiReply}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  Load AI Build Plan
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
