import {
  Archive,
  Compass,
  Layers,
  MoonStar,
  MonitorDown,
  ScrollText,
  Smartphone,
  Terminal,
  Usb,
  Unplug,
  X,
} from 'lucide-react';
import type {
  CaptureSource,
  ConnectionStatus,
  DeviceInfo,
  LogBuffer,
  LogStats,
  WorkspaceView,
} from '../types/logs';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  activeBuffer: LogBuffer;
  onSelectBuffer: (buffer: LogBuffer) => void;
  stats: LogStats;
  hasLogs: boolean;
  snapshotCount: number;
  connectionStatus: ConnectionStatus;
  device: DeviceInfo | null;
  source: CaptureSource | null;
  onConnectUsb: () => void;
  onDisconnectUsb: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: WorkspaceView; label: string; icon: typeof ScrollText }[] = [
  { id: 'guide', label: 'Guided Setup', icon: Compass },
  { id: 'pixelos', label: 'PixelOS Builder', icon: Layers },
  { id: 'lunaris', label: 'Lunaris AOSP 3.14', icon: MoonStar },
  { id: 'logs', label: 'Phone Logs', icon: ScrollText },
  { id: 'device', label: 'Device Details', icon: Smartphone },
  { id: 'commands', label: 'Terminal Helper', icon: Terminal },
  { id: 'snapshots', label: 'Saved Logs', icon: Archive },
  { id: 'desktop', label: 'Windows App', icon: MonitorDown },
];

const BUFFER_ITEMS: { id: LogBuffer; label: string }[] = [
  { id: 'all', label: 'All Buffers' },
  { id: 'main', label: 'Main' },
  { id: 'system', label: 'System' },
  { id: 'crash', label: 'Crash' },
  { id: 'events', label: 'Events' },
  { id: 'radio', label: 'Radio' },
];

export function Sidebar({
  activeView,
  onSelectView,
  activeBuffer,
  onSelectBuffer,
  stats,
  hasLogs,
  snapshotCount,
  connectionStatus,
  device,
  source,
  onConnectUsb,
  onDisconnectUsb,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const isConnected = connectionStatus === 'connected';
  const isConnecting =
    connectionStatus === 'requesting' ||
    connectionStatus === 'connecting' ||
    connectionStatus === 'authorizing';

  const handleNav = (view: WorkspaceView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const handleBuffer = (buffer: LogBuffer) => {
    onSelectBuffer(buffer);
    if (activeView !== 'logs') {
      onSelectView('logs');
    }
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex h-14 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <a
          href="#logs"
          onClick={(e) => {
            e.preventDefault();
            handleNav('logs');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
        >
          LogBridge
        </a>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Primary workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Workspace
          </div>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            const trailing =
              id === 'snapshots' && snapshotCount > 0
                ? snapshotCount
                : id === 'logs' && hasLogs
                  ? stats.total
                  : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  active
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`} />
                  <span className="truncate">{label}</span>
                </span>
                {trailing !== null && (
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {trailing}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="px-2.5 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Logcat Buffers
          </div>
          {BUFFER_ITEMS.map((item) => {
            const count = item.id === 'all' ? stats.total : stats.byBuffer[item.id];
            const active = activeView === 'logs' && activeBuffer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleBuffer(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span>{item.label}</span>
                <span className={`text-xs font-mono tabular-nums ${active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {hasLogs && (
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 px-2.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Severity Summary
            </div>
            <dl className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <dt className="text-rose-700 dark:text-rose-400 font-medium">Fatal</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.F}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-red-600 dark:text-red-400 font-medium">Error</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.E}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-amber-700 dark:text-amber-400 font-medium">Warn</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.W}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-teal-700 dark:text-teal-400 font-medium">Info</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.I}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-sky-700 dark:text-sky-400 font-medium">Debug</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.D}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400 font-medium">Verbose</dt>
                <dd className="font-mono text-slate-700 dark:text-slate-300">{stats.byLevel.V}</dd>
              </div>
            </dl>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
        <div className="space-y-0.5 text-xs">
          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
            {isConnected && device
              ? `${device.manufacturer} ${device.model}`
              : source === 'sample'
                ? 'Sample Capture Loaded'
                : source === 'file'
                  ? 'Imported Log File'
                  : 'No Device Connected'}
          </div>
          <div className="text-slate-500 dark:text-slate-400 truncate">
            {isConnected && device
              ? `USB-C · Android ${device.androidVersion}`
              : source === 'sample'
                ? 'Demo data · Not live USB'
                : source === 'file'
                  ? 'Local file · Offline'
                  : 'WebUSB ADB ready when standalone'}
          </div>
        </div>

        {isConnected ? (
          <button
            type="button"
            onClick={onDisconnectUsb}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Unplug className="w-3.5 h-3.5" />
            Disconnect Device
          </button>
        ) : (
          <button
            type="button"
            onClick={onConnectUsb}
            disabled={isConnecting}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Usb className="w-3.5 h-3.5" />
            {isConnecting ? 'Connecting...' : 'Connect USB-C'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-full">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
