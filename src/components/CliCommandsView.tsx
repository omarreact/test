import { useMemo, useState } from 'react';
import { Check, Copy, FileUp } from 'lucide-react';
import type { LogBuffer, LogLevel } from '../types/logs';
import { buildAdbCommand } from '../utils/logExporter';
import { ALL_LOG_LEVELS, LOG_LEVEL_LABELS } from '../utils/logcatParser';

interface CliCommandsViewProps {
  onTriggerImport: () => void;
}

const BUFFER_LIST: Exclude<LogBuffer, 'all'>[] = ['main', 'system', 'crash', 'events', 'radio'];

export function CliCommandsView({ onTriggerImport }: CliCommandsViewProps) {
  const [shell, setShell] = useState<'unix' | 'powershell'>('unix');
  const [buffers, setBuffers] = useState<Exclude<LogBuffer, 'all'>[]>(['main', 'system', 'crash']);
  const [minLevel, setMinLevel] = useState<LogLevel>('I');
  const [tag, setTag] = useState('');
  const [tailLines, setTailLines] = useState(5000);
  const [filename, setFilename] = useState('android-logcat.log');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const exportCmd = useMemo(
    () => buildAdbCommand({ shell, buffers, minLevel, tag, tailLines, filename }),
    [shell, buffers, minLevel, tag, tailLines, filename]
  );

  const toggleBuffer = (buf: Exclude<LogBuffer, 'all'>) => {
    setBuffers((prev) => {
      if (prev.includes(buf)) {
        return prev.length > 1 ? prev.filter((b) => b !== buf) : prev;
      }
      return [...prev, buf];
    });
  };

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore
    }
  };

  const utilityCommands = [
    {
      key: 'devices',
      title: '1. Verify USB-C device detection',
      desc: 'Confirm the phone appears as "device" (not "unauthorized" or empty).',
      cmd: 'adb devices -l',
    },
    {
      key: 'kill',
      title: '2. Release USB port for browser WebUSB',
      desc: 'Stop the desktop ADB daemon if LogBridge reports the USB interface is busy.',
      cmd: 'adb kill-server',
    },
    {
      key: 'bugreport',
      title: '3. Export full system bugreport archive',
      desc: 'Captures all logcat buffers, dumpsys metrics, ANR traces, and build properties.',
      cmd: 'adb bugreport android-bugreport.zip',
    },
    {
      key: 'props',
      title: '4. Export device build properties',
      desc: 'Save hardware model, Android OS version, SDK level, and build fingerprint.',
      cmd:
        shell === 'powershell'
          ? 'adb shell getprop | Out-File -Encoding utf8 device-props.txt'
          : 'adb shell getprop > "device-props.txt"',
    },
  ];

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              ADB Terminal Command Builder
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Export logs directly from your computer terminal using Android Platform Tools, then
              import the resulting file here to inspect and filter.
            </p>
          </div>
          <button
            type="button"
            onClick={onTriggerImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5" />
            Import Output File
          </button>
        </div>

        <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Custom Logcat Export Command
            </h2>
            <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setShell('unix')}
                aria-pressed={shell === 'unix'}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  shell === 'unix'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                macOS / Linux
              </button>
              <button
                type="button"
                onClick={() => setShell('powershell')}
                aria-pressed={shell === 'powershell'}
                className={`px-3 py-1.5 text-xs font-medium transition-colors border-l border-slate-200 dark:border-slate-700 ${
                  shell === 'powershell'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                Windows PowerShell
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="cli-level" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Minimum Severity
              </label>
              <select
                id="cli-level"
                value={minLevel}
                onChange={(e) => setMinLevel(e.target.value as LogLevel)}
                className="w-full px-2.5 py-2 rounded-md text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                {ALL_LOG_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl} — {LOG_LEVEL_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-tail" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Max Recent Lines
              </label>
              <select
                id="cli-tail"
                value={tailLines}
                onChange={(e) => setTailLines(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-md text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value={1000}>Last 1,000 lines</option>
                <option value={5000}>Last 5,000 lines</option>
                <option value={20000}>Last 20,000 lines</option>
                <option value={0}>Entire buffer</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-tag" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Tag Filter (optional)
              </label>
              <input
                id="cli-tag"
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="e.g. ActivityManager"
                className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="cli-filename" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Output Filename
              </label>
              <input
                id="cli-filename"
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                className="w-full px-2.5 py-2 rounded-md text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Buffers
            </span>
            <div className="flex flex-wrap gap-2">
              {BUFFER_LIST.map((buf) => {
                const active = buffers.includes(buf);
                return (
                  <button
                    key={buf}
                    type="button"
                    onClick={() => toggleBuffer(buf)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {buf}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-start justify-between gap-3 p-3.5 rounded-md bg-slate-950 text-slate-100">
            <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-all flex-1">
              {exportCmd}
            </pre>
            <button
              type="button"
              onClick={() => copy(exportCmd, 'main')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 shrink-0 transition-colors"
            >
              {copiedKey === 'main' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Helpful ADB Utilities
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {utilityCommands.map((item) => (
              <div key={item.key} className="py-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                </div>
                <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <code className="font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
                    {item.cmd}
                  </code>
                  <button
                    type="button"
                    onClick={() => copy(item.cmd, item.key)}
                    aria-label={`Copy command ${item.cmd}`}
                    className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0"
                  >
                    {copiedKey === item.key ? (
                      <Check className="w-3.5 h-3.5 text-teal-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
