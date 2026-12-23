import {
  Bookmark,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { LogFilter, LogLevel, TagCount } from '../types/logs';
import { ALL_LOG_LEVELS, LOG_LEVEL_LABELS } from '../utils/logcatParser';

interface LogToolbarProps {
  filter: LogFilter;
  onChangeFilter: (patch: Partial<LogFilter>) => void;
  onToggleLevel: (level: LogLevel) => void;
  onResetFilters: () => void;
  regexError: string | null;
  topTags: TagCount[];
  totalCount: number;
  filteredCount: number;
  bookmarkCount: number;
  isUsbConnected: boolean;
  isStreaming: boolean;
  onToggleStream: () => void;
  onRefreshDump: () => void;
  isLoadingDump: boolean;
  onClearView: () => void;
}

const LEVEL_ACTIVE_STYLES: Record<LogLevel, string> = {
  V: 'bg-slate-600 text-white border-slate-600 dark:bg-slate-500 dark:border-slate-500',
  D: 'bg-sky-700 text-white border-sky-700 dark:bg-sky-600 dark:border-sky-600',
  I: 'bg-teal-700 text-white border-teal-700 dark:bg-teal-600 dark:border-teal-600',
  W: 'bg-amber-600 text-white border-amber-600 dark:bg-amber-600 dark:border-amber-600',
  E: 'bg-red-600 text-white border-red-600 dark:bg-red-600 dark:border-red-600',
  F: 'bg-rose-800 text-white border-rose-800 dark:bg-rose-700 dark:border-rose-700',
};

export function LogToolbar({
  filter,
  onChangeFilter,
  onToggleLevel,
  onResetFilters,
  regexError,
  topTags,
  totalCount,
  filteredCount,
  bookmarkCount,
  isUsbConnected,
  isStreaming,
  onToggleStream,
  onRefreshDump,
  isLoadingDump,
  onClearView,
}: LogToolbarProps) {
  const hasActiveFilter =
    Boolean(filter.search.trim()) ||
    Boolean(filter.tag) ||
    Boolean(filter.pid) ||
    filter.bookmarkedOnly ||
    filter.levels.length !== ALL_LOG_LEVELS.length;

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filter.search}
            onChange={(e) => onChangeFilter({ search: e.target.value })}
            placeholder="Search messages, tags, or PIDs..."
            aria-label="Search logs"
            className={`w-full pl-9 pr-20 py-1.5 rounded-md text-sm bg-slate-50 dark:bg-slate-950 border text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
              regexError
                ? 'border-red-400 dark:border-red-700'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {filter.search && (
              <button
                type="button"
                onClick={() => onChangeFilter({ search: '' })}
                aria-label="Clear search query"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeFilter({ useRegex: !filter.useRegex })}
              aria-pressed={filter.useRegex}
              title="Toggle regular expression matching"
              className={`px-1.5 py-0.5 rounded text-xs font-mono transition-colors ${
                filter.useRegex
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              .*
            </button>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter by log severity"
          className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0"
        >
          {ALL_LOG_LEVELS.map((level) => {
            const active = filter.levels.includes(level);
            return (
              <button
                key={level}
                type="button"
                onClick={() => onToggleLevel(level)}
                aria-pressed={active}
                title={`${LOG_LEVEL_LABELS[level]} (${level})`}
                className={`px-2.5 py-1.5 text-xs font-mono font-medium transition-colors border-r last:border-r-0 border-slate-200 dark:border-slate-700 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                  active
                    ? LEVEL_ACTIVE_STYLES[level]
                    : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={filter.tag}
            onChange={(e) => onChangeFilter({ tag: e.target.value })}
            aria-label="Filter by tag"
            className="max-w-[170px] px-2.5 py-1.5 rounded-md text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="">All tags</option>
            {topTags.map((t) => (
              <option key={t.tag} value={t.tag}>
                {t.tag} ({t.count})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onChangeFilter({ bookmarkedOnly: !filter.bookmarkedOnly })}
            aria-pressed={filter.bookmarkedOnly}
            aria-label="Show bookmarked logs only"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
              filter.bookmarkedOnly
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{bookmarkCount}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            Showing <strong className="font-semibold text-slate-900 dark:text-slate-100">{filteredCount}</strong> of{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">{totalCount}</strong> lines
          </span>
          {filter.pid && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onChangeFilter({ pid: '' })}
                className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400"
              >
                PID {filter.pid}
                <X className="w-3 h-3" />
              </button>
            </>
          )}
          {hasActiveFilter && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onResetFilters}
                className="text-teal-700 dark:text-teal-400 hover:underline font-medium"
              >
                Reset filters
              </button>
            </>
          )}
          {regexError && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-600 dark:text-red-400 font-medium">
                Regex error: {regexError}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isUsbConnected && (
            <>
              <button
                type="button"
                onClick={onToggleStream}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors whitespace-nowrap ${
                  isStreaming
                    ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {isStreaming ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause Live
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Start Live
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onRefreshDump}
                disabled={isLoadingDump}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDump ? 'animate-spin' : ''}`} />
                Re-read Buffer
              </button>
              {isStreaming && (
                <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium">
                  <Radio className="w-3.5 h-3.5" />
                  Live
                </span>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onClearView}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
