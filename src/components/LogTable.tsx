import { useMemo, useState } from 'react';
import { Bookmark, ChevronDown } from 'lucide-react';
import type { LogEntry, LogLevel } from '../types/logs';
import { LOG_LEVEL_LABELS } from '../utils/logcatParser';

interface LogTableProps {
  entries: LogEntry[];
  selectedId: number | null;
  bookmarkedIds: Set<number>;
  onSelectEntry: (entry: LogEntry) => void;
  onToggleBookmark: (id: number) => void;
  onResetFilters: () => void;
}

const LEVEL_TEXT_STYLES: Record<LogLevel, string> = {
  V: 'text-slate-500 dark:text-slate-400',
  D: 'text-sky-700 dark:text-sky-400',
  I: 'text-teal-700 dark:text-teal-400',
  W: 'text-amber-700 dark:text-amber-400',
  E: 'text-red-600 dark:text-red-400 font-semibold',
  F: 'text-rose-800 dark:text-rose-300 font-semibold',
};

const ROW_BG_TINT: Partial<Record<LogLevel, string>> = {
  E: 'bg-red-50/40 dark:bg-red-950/15',
  F: 'bg-rose-50/70 dark:bg-rose-950/30',
  W: 'bg-amber-50/30 dark:bg-amber-950/10',
};

const PAGE_SIZE = 300;

export function LogTable({
  entries,
  selectedId,
  bookmarkedIds,
  onSelectEntry,
  onToggleBookmark,
  onResetFilters,
}: LogTableProps) {
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const visibleEntries = useMemo(
    () => entries.slice(0, visibleLimit),
    [entries, visibleLimit]
  );

  if (entries.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div className="space-y-3 max-w-sm">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            No matching log lines
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Adjust your search query, severity filter, or selected buffer to see captured entries.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-md text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto log-scroll bg-white dark:bg-slate-950">
      <table className="w-full border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
          <tr>
            <th scope="col" className="w-9 px-2 py-2.5 text-center">
              <span className="sr-only">Bookmark</span>
            </th>
            <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">Timestamp</th>
            <th scope="col" className="px-2 py-2.5 whitespace-nowrap">Level</th>
            <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap hidden sm:table-cell">Buffer</th>
            <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap hidden md:table-cell text-right">PID/TID</th>
            <th scope="col" className="px-2.5 py-2.5 whitespace-nowrap">Tag</th>
            <th scope="col" className="px-3 py-2.5">Message</th>
          </tr>
        </thead>
        <tbody className="font-mono text-xs divide-y divide-slate-100 dark:divide-slate-800/80">
          {visibleEntries.map((entry) => {
            const isSelected = selectedId === entry.id;
            const isBookmarked = bookmarkedIds.has(entry.id);
            const firstLine = entry.message.split('\n')[0];
            const extraLines = entry.message.split('\n').length - 1;
            return (
              <tr
                key={entry.id}
                onClick={() => onSelectEntry(entry)}
                className={`cursor-pointer transition-colors align-top ${
                  isSelected
                    ? 'bg-teal-50/80 dark:bg-teal-950/40'
                    : `${ROW_BG_TINT[entry.level] ?? ''} hover:bg-slate-50 dark:hover:bg-slate-900/70`
                }`}
              >
                <td className="px-2 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(entry.id)}
                    aria-label={isBookmarked ? `Remove bookmark for ${entry.tag}` : `Bookmark ${entry.tag} log`}
                    aria-pressed={isBookmarked}
                    className={`p-0.5 rounded transition-colors ${
                      isBookmarked
                        ? 'text-amber-500'
                        : 'text-slate-300 dark:text-slate-700 hover:text-slate-500 dark:hover:text-slate-400'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                  </button>
                </td>
                <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                  {entry.timestamp}
                </td>
                <td className={`px-2 py-2 whitespace-nowrap ${LEVEL_TEXT_STYLES[entry.level]}`}>
                  <span title={LOG_LEVEL_LABELS[entry.level]}>
                    {entry.level === 'W' ? 'Warn' : LOG_LEVEL_LABELS[entry.level]}
                  </span>
                </td>
                <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap hidden sm:table-cell">
                  {entry.buffer}
                </td>
                <td className="px-2.5 py-2 text-slate-500 dark:text-slate-400 whitespace-nowrap hidden md:table-cell text-right tabular-nums">
                  {entry.pid}/{entry.tid}
                </td>
                <td className="px-2.5 py-2 text-slate-800 dark:text-slate-200 font-medium whitespace-nowrap max-w-[180px] truncate">
                  {entry.tag}
                </td>
                <td className="px-3 py-2 text-slate-700 dark:text-slate-300 break-words max-w-[560px]">
                  <button
                    type="button"
                    onClick={() => onSelectEntry(entry)}
                    className="text-left w-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-teal-600 rounded"
                  >
                    <span>{firstLine}</span>
                    {extraLines > 0 && (
                      <span className="ml-2 text-slate-500 dark:text-slate-400">
                        (+{extraLines} lines)
                      </span>
                    )}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {entries.length > visibleLimit && (
        <div className="p-4 flex items-center justify-center border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            Load next {Math.min(PAGE_SIZE, entries.length - visibleLimit)} lines ({entries.length - visibleLimit} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
