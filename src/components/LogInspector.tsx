import { useState } from 'react';
import { Bookmark, Check, Copy, Filter, X } from 'lucide-react';
import type { LogEntry } from '../types/logs';
import { LOG_LEVEL_LABELS } from '../utils/logcatParser';

interface LogInspectorProps {
  entry: LogEntry;
  isBookmarked: boolean;
  onToggleBookmark: (id: number) => void;
  onFilterByTag: (tag: string) => void;
  onFilterByPid: (pid: string) => void;
  onClose: () => void;
}

export function LogInspector({
  entry,
  isBookmarked,
  onToggleBookmark,
  onFilterByTag,
  onFilterByPid,
  onClose,
}: LogInspectorProps) {
  const [copiedField, setCopiedField] = useState<'message' | 'raw' | null>(null);

  const copyText = async (text: string, field: 'message' | 'raw') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <aside
      aria-label="Log entry details"
      className="w-full lg:w-[380px] xl:w-[420px] shrink-0 h-full bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {entry.tag}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {entry.level} · {LOG_LEVEL_LABELS[entry.level]} · {entry.buffer}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleBookmark(entry.id)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark entry'}
            aria-pressed={isBookmarked}
            className={`p-1.5 rounded-md transition-colors ${
              isBookmarked
                ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close entry details"
            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto log-scroll p-4 space-y-5">
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Timestamp</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {entry.timestamp}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Entry ID</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              #{entry.id}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Process (PID)</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {entry.pid}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Thread (TID)</dt>
            <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {entry.tid}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onFilterByTag(entry.tag)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Filter className="w-3.5 h-3.5" />
            Filter by tag
          </button>
          {entry.pid !== '—' && (
            <button
              type="button"
              onClick={() => onFilterByPid(entry.pid)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Filter className="w-3.5 h-3.5" />
              Filter PID {entry.pid}
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Message</h3>
            <button
              type="button"
              onClick={() => copyText(entry.message, 'message')}
              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              {copiedField === 'message' ? (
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
          </div>
          <pre className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11.5px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre overflow-x-auto log-scroll">
            {entry.message}
          </pre>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Raw Log Line</h3>
            <button
              type="button"
              onClick={() => copyText(entry.raw, 'raw')}
              className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            >
              {copiedField === 'raw' ? (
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
          </div>
          <pre className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap break-all overflow-x-auto">
            {entry.raw}
          </pre>
        </div>
      </div>
    </aside>
  );
}
