import { Archive, Download, FolderOpen, Trash2 } from 'lucide-react';
import type { SavedSnapshot } from '../types/logs';
import { sanitizeFilename, triggerFileDownload } from '../utils/logExporter';

interface SnapshotsViewProps {
  snapshots: SavedSnapshot[];
  onLoadSnapshot: (snapshot: SavedSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onGoToLogs: () => void;
}

export function SnapshotsView({
  snapshots,
  onLoadSnapshot,
  onDeleteSnapshot,
  onGoToLogs,
}: SnapshotsViewProps) {
  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Saved Snapshots
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Captures saved locally in your browser so you can reopen or re-export them anytime.
          </p>
        </div>

        {snapshots.length === 0 ? (
          <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
            <Archive className="w-6 h-6 mx-auto text-slate-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No saved snapshots yet
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
              Capture logs over USB-C, import a file, or load sample data, then choose Save Snapshot
              from the Export dialog.
            </p>
            <button
              type="button"
              onClick={onGoToLogs}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 text-white transition-colors"
            >
              Go to System Logs
            </button>
          </div>
        ) : (
          <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {snap.name}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>{snap.deviceLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{snap.entryCount} lines</span>
                    <span aria-hidden="true">·</span>
                    <span className={snap.fatalCount + snap.errorCount > 0 ? 'text-red-600 dark:text-red-400 font-medium' : ''}>
                      {snap.fatalCount + snap.errorCount} err/fatal
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(snap.capturedAt).toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadSnapshot(snap)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerFileDownload(
                        snap.rawLog,
                        `${sanitizeFilename(snap.name)}.log`,
                        'text/plain;charset=utf-8'
                      )
                    }
                    aria-label={`Download snapshot ${snap.name}`}
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnapshot(snap.id)}
                    aria-label={`Delete snapshot ${snap.name}`}
                    className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
