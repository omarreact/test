import { useEffect, useMemo, useState } from 'react';
import { Archive, Check, Copy, Download, X } from 'lucide-react';
import type { DeviceInfo, ExportFormat, LogEntry } from '../types/logs';
import {
  formatBytes,
  generateExportContent,
  sanitizeFilename,
  triggerFileDownload,
} from '../utils/logExporter';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  allEntries: LogEntry[];
  filteredEntries: LogEntry[];
  captureName: string;
  device: DeviceInfo | null;
  onSaveSnapshot: (name: string) => void;
}

const FORMAT_OPTIONS: { id: ExportFormat; label: string; ext: string; desc: string }[] = [
  { id: 'log', label: 'Raw Logcat', ext: '.log', desc: 'Standard threadtime log format' },
  { id: 'txt', label: 'Formatted Text', ext: '.txt', desc: 'Readable file with device header' },
  { id: 'json', label: 'Structured JSON', ext: '.json', desc: 'Parsed fields plus metadata' },
  { id: 'csv', label: 'Spreadsheet CSV', ext: '.csv', desc: 'RFC-4180 escaped columns' },
  { id: 'report', label: 'Diagnostic Report', ext: '.txt', desc: 'Summary, top tags, errors & fatals' },
];

export function ExportModal({
  open,
  onClose,
  allEntries,
  filteredEntries,
  captureName,
  device,
  onSaveSnapshot,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('log');
  const [scope, setScope] = useState<'filtered' | 'all'>('filtered');
  const [baseName, setBaseName] = useState(() => sanitizeFilename(captureName || 'android-system-logs'));
  const [copied, setCopied] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (open) {
      setBaseName(sanitizeFilename(captureName || 'android-system-logs'));
    }
  }, [open, captureName]);

  const selectedEntries = scope === 'filtered' ? filteredEntries : allEntries;

  const generated = useMemo(() => {
    return generateExportContent(selectedEntries, format, {
      captureName: baseName || captureName,
      device,
      scopeLabel: scope === 'filtered' ? `Filtered (${filteredEntries.length} of ${allEntries.length})` : `All captured (${allEntries.length})`,
    });
  }, [selectedEntries, format, baseName, captureName, device, scope, filteredEntries.length, allEntries.length]);

  const byteSize = useMemo(() => new Blob([generated.content]).size, [generated.content]);
  const finalFilename = `${sanitizeFilename(baseName)}${format === 'report' ? '-report' : ''}.${generated.extension}`;

  if (!open) return null;

  const handleDownload = () => {
    triggerFileDownload(generated.content, finalFilename, generated.mimeType);
    onClose();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveSnapshot = () => {
    onSaveSnapshot(baseName.trim() || captureName || 'Android Log Capture');
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="export-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Export System Logs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {selectedEntries.length} entries · {formatBytes(byteSize)} · {finalFilename}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="export-filename" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              File name
            </label>
            <input
              id="export-filename"
              type="text"
              value={baseName}
              onChange={(e) => setBaseName(e.target.value)}
              className="w-full px-3 py-2 rounded-md text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Entries to include
            </span>
            <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden">
              <button
                type="button"
                onClick={() => setScope('filtered')}
                aria-pressed={scope === 'filtered'}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors tabular-nums ${
                  scope === 'filtered'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Filtered ({filteredEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                aria-pressed={scope === 'all'}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors border-l border-slate-200 dark:border-slate-700 tabular-nums ${
                  scope === 'all'
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                All Captured ({allEntries.length})
              </button>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Export format
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const active = format === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    aria-pressed={active}
                    className={`text-left p-3 rounded-md border transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {opt.label}
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {opt.ext}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {savedToast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-600" />
                  Saved
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  Save Snapshot
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Text
                </>
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            disabled={selectedEntries.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download {generated.extension.toUpperCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
