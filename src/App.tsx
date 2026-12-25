/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileUp,
  Menu,
  Moon,
  Sun,
  Usb,
} from 'lucide-react';
import type {
  CaptureSource,
  ConnectionStatus,
  DeviceInfo,
  LogBuffer,
  LogEntry,
  LogFilter,
  LogLevel,
  SavedSnapshot,
  WorkspaceView,
} from './types/logs';
import {
  ALL_LOG_LEVELS,
  buildDeviceInfoFromProps,
  computeLogStats,
  filterLogs,
  getTopTags,
  parseLogcatText,
} from './utils/logcatParser';
import { formatAsRawLog } from './utils/logExporter';
import { loadSampleEntries, SAMPLE_DEVICE_INFO } from './utils/sampleLogs';
import {
  deleteSnapshot,
  loadSavedSnapshots,
  loadThemePreference,
  saveSnapshot,
  saveThemePreference,
} from './utils/storage';
import {
  clearDeviceLogcat,
  connectAndroidDevice,
  connectPairedAndroidDevice,
  detectWebUsbEnvironment,
  dumpLogcat,
  fetchDeviceInfo,
  formatUsbError,
  getPairedAndroidDevices,
  startLogcatStream,
  subscribeUsbHotplug,
  type ActiveAdbSession,
  type StreamController,
} from './services/webUsbAdb';
import type { ParsedAiBlueprint } from './utils/deviceAdvisor';
import { Sidebar } from './components/Sidebar';
import { EmptyWorkspace } from './components/EmptyWorkspace';
import { LogToolbar } from './components/LogToolbar';
import { LogTable } from './components/LogTable';
import { LogInspector } from './components/LogInspector';
import { ExportModal } from './components/ExportModal';
import { DeviceView } from './components/DeviceView';
import { CliCommandsView } from './components/CliCommandsView';
import { SnapshotsView } from './components/SnapshotsView';
import { PixelOsView } from './components/PixelOsView';
import { LunarisView } from './components/LunarisView';
import { GuideView } from './components/GuideView';
import { WindowsAppView } from './components/WindowsAppView';
import { getDesktopApi } from './services/desktopBridge';

const DEFAULT_FILTER: LogFilter = {
  search: '',
  useRegex: false,
  levels: [...ALL_LOG_LEVELS],
  buffer: 'all',
  tag: '',
  pid: '',
  bookmarkedOnly: false,
};

const VIEW_TITLES: Record<WorkspaceView, string> = {
  guide: 'Guided Setup',
  logs: 'Phone Logs',
  device: 'Device Details',
  pixelos: 'PixelOS Builder',
  lunaris: 'Lunaris AOSP 3.14',
  commands: 'Terminal Helper',
  snapshots: 'Saved Logs',
  desktop: 'Windows App',
};

const MAX_IN_MEMORY_LOGS = 20_000;

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeView, setActiveView] = useState<WorkspaceView>('guide');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [source, setSource] = useState<CaptureSource | null>(null);
  const [captureName, setCaptureName] = useState('android-system-logs');
  const [device, setDevice] = useState<DeviceInfo | null>(null);

  const [filter, setFilter] = useState<LogFilter>(DEFAULT_FILTER);
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<number>>(() => new Set());
  const [exportOpen, setExportOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('disconnected');
  const [connectionDetail, setConnectionDetail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingDump, setIsLoadingDump] = useState(false);
  const [isRefreshingDevice, setIsRefreshingDevice] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pairedDeviceCount, setPairedDeviceCount] = useState(0);
  const [connectedBlueprint, setConnectedBlueprint] = useState<ParsedAiBlueprint | null>(null);

  const [snapshots, setSnapshots] = useState<SavedSnapshot[]>(() => loadSavedSnapshots());

  const usbEnv = useMemo(() => detectWebUsbEnvironment(), []);
  const sessionRef = useRef<ActiveAdbSession | null>(null);
  const streamRef = useRef<StreamController | null>(null);
  const nextIdRef = useRef(1);
  const lineCarryRef = useRef('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exportOpen) setExportOpen(false);
        else if (selectedEntryId !== null) setSelectedEntryId(null);
        else if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, selectedEntryId, mobileMenuOpen]);

  useEffect(() => {
    return () => {
      streamRef.current?.stop();
      sessionRef.current?.close();
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const stats = useMemo(() => computeLogStats(entries), [entries]);
  const topTags = useMemo(() => getTopTags(entries, 60), [entries]);
  const { filtered: filteredEntries, regexError } = useMemo(
    () => filterLogs(entries, filter, bookmarkedIds),
    [entries, filter, bookmarkedIds]
  );

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedEntryId) ?? null,
    [entries, selectedEntryId]
  );

  const stopStream = useCallback(async () => {
    if (streamRef.current) {
      await streamRef.current.stop();
      streamRef.current = null;
    }
    setIsStreaming(false);
    lineCarryRef.current = '';
  }, []);

  const handleDisconnectUsb = useCallback(async () => {
    await stopStream();
    if (sessionRef.current) {
      await sessionRef.current.close();
      sessionRef.current = null;
    }
    setConnectionStatus('disconnected');
    setConnectionDetail('');
    setErrorMessage(null);
    showNotice('Disconnected from USB-C device.');
  }, [stopStream, showNotice]);

  const handleRefreshDump = useCallback(
    async (sessionOverride?: ActiveAdbSession, bufferOverride?: LogBuffer) => {
      const session = sessionOverride ?? sessionRef.current;
      if (!session) return;
      const targetBuffer = bufferOverride ?? filter.buffer;
      setIsLoadingDump(true);
      setErrorMessage(null);
      try {
        const raw = await dumpLogcat(session.adb, targetBuffer, 3000);
        const parsed = parseLogcatText(raw, {
          defaultBuffer: targetBuffer === 'all' ? 'main' : targetBuffer,
          startId: 1,
          inferBuffer: targetBuffer === 'all',
        });
        nextIdRef.current = parsed.nextId;
        setEntries(parsed.entries);
        setSource('usb');
        setSelectedEntryId(null);
        setBookmarkedIds(new Set());
        showNotice(`Read ${parsed.entries.length} log lines from device.`);
      } catch (err) {
        setErrorMessage(formatUsbError(err, usbEnv));
      } finally {
        setIsLoadingDump(false);
      }
    },
    [filter.buffer, usbEnv, showNotice]
  );

  useEffect(() => {
    let active = true;
    const checkPaired = async (autoOpen = false) => {
      const paired = await getPairedAndroidDevices();
      if (!active) return;
      setPairedDeviceCount(paired.length);
      if (autoOpen && paired.length > 0 && !sessionRef.current) {
        try {
          const session = await connectPairedAndroidDevice(paired[0], (status, detail) => {
            if (!active) return;
            setConnectionStatus(status);
            setConnectionDetail(detail ?? '');
          });
          if (!active) {
            await session.close();
            return;
          }
          sessionRef.current = session;
          const info = await fetchDeviceInfo(session.adb, session.serial);
          if (!active) return;
          setDevice(info);
          setCaptureName(`${info.model}-${new Date().toISOString().slice(0, 10)}`);
          showNotice(`Auto-detected ${info.manufacturer} ${info.model} over USB-C.`);
        } catch {
          // Leave in disconnected state so user can connect manually
        }
      }
    };

    void checkPaired(true);

    const unsubscribe = subscribeUsbHotplug(
      () => {
        showNotice('USB device plugged in — checking Android device...');
        void checkPaired(true);
      },
      () => {
        void checkPaired(false);
        if (sessionRef.current) {
          void handleDisconnectUsb();
        }
      }
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [handleDisconnectUsb, showNotice]);

  const handleSelectPresetDevice = useCallback(
    (preset: 'innova10' | 'pixel8pro') => {
      if (preset === 'innova10') {
        setDevice({
          serial: 'EXAMPLE-INNOVA10',
          model: 'Innova 10',
          manufacturer: 'Symphony',
          brand: 'symphony',
          device: 'innova10',
          androidVersion: '12',
          sdkVersion: '31',
          buildId: 'innova10_HW1_V12',
          abi: 'arm64-v8a',
          isSample: true,
          rawProps: {
            'ro.product.device': 'innova10',
            'ro.board.platform': 'mt6765',
            'ro.hardware': 'mt6765',
            'ro.treble.enabled': 'true',
            'ro.boot.dynamic_partitions': 'true',
          },
        });
        showNotice('Loaded Symphony Innova 10 example — no official PixelOS build found.');
      } else {
        setDevice({
          ...SAMPLE_DEVICE_INFO,
          model: 'Pixel 8 Pro',
          manufacturer: 'Google',
          device: 'husky',
          rawProps: {
            'ro.product.device': 'husky',
            'ro.board.platform': 'zuma',
            'ro.treble.enabled': 'true',
            'ro.boot.dynamic_partitions': 'true',
          },
        });
        showNotice('Loaded Pixel 8 Pro example — official PixelOS build available.');
      }
    },
    [showNotice]
  );

  const handleApplyAiBlueprint = useCallback(
    (bp: ParsedAiBlueprint) => {
      setConnectedBlueprint(bp);
      setActiveView('pixelos');
      showNotice(bp.summary);
    },
    [showNotice]
  );

  const handleConnectUsb = useCallback(async () => {
    setErrorMessage(null);

    // When running inside the installed Windows Electron app, use native adb.exe directly.
    const desktopApi = getDesktopApi();
    if (desktopApi) {
      setConnectionStatus('connecting');
      setConnectionDetail('Scanning connected USB devices with native adb.exe...');
      try {
        const list = await desktopApi.listDevices();
        const ready = list.find((d) => d.transport === 'adb' && d.state === 'device') ?? list[0];
        if (!ready) {
          setConnectionStatus('error');
          setErrorMessage('No Android device detected by adb.exe or fastboot.exe. Enable USB debugging and check Windows USB drivers.');
          return;
        }
        if (ready.state === 'unauthorized') {
          setConnectionStatus('authorizing');
          setErrorMessage('Unlock your phone and tap Allow on the "Allow USB debugging?" prompt, then click Connect again.');
          return;
        }
        if (ready.transport === 'adb' && ready.state === 'device') {
          const [propRes, logRes] = await Promise.all([
            desktopApi.runAdbShell(ready.serial, 'getprop'),
            desktopApi.dumpLogcat(ready.serial, 'all', 3000),
          ]);
          const props: Record<string, string> = {};
          if (propRes.ok) {
            for (const line of propRes.stdout.split(/\r?\n/)) {
              const m = line.match(/^\[([^\]]+)\]:\s*\[(.*)\]$/);
              if (m) props[m[1]] = m[2];
            }
          }
          const info = buildDeviceInfoFromProps(props, ready.serial);
          setDevice(info);
          setCaptureName(`${info.model}-${new Date().toISOString().slice(0, 10)}`);
          setConnectionStatus('connected');
          setConnectionDetail(`Connected natively via adb.exe (${ready.serial})`);
          if (logRes.ok) {
            const parsed = parseLogcatText(logRes.stdout, { startId: 1, inferBuffer: true });
            nextIdRef.current = parsed.nextId;
            setEntries(parsed.entries);
            setSource('usb');
          }
          showNotice(`Connected natively to ${info.manufacturer} ${info.model}.`);
          return;
        }
        setConnectionStatus('connected');
        setErrorMessage(`Device ${ready.serial} is currently in ${ready.state} mode. Open Windows App to flash or reboot.`);
        setActiveView('desktop');
        return;
      } catch (err) {
        setConnectionStatus('error');
        setErrorMessage(err instanceof Error ? err.message : 'Native ADB connection failed.');
        return;
      }
    }

    if (!usbEnv.supported) {
      setConnectionStatus('error');
      setErrorMessage(usbEnv.reason ?? 'WebUSB is unavailable in this browser.');
      return;
    }

    try {
      await stopStream();
      if (sessionRef.current) {
        await sessionRef.current.close();
        sessionRef.current = null;
      }

      const session = await connectAndroidDevice((status, detail) => {
        setConnectionStatus(status);
        setConnectionDetail(detail ?? '');
      });
      sessionRef.current = session;

      const info = await fetchDeviceInfo(session.adb, session.serial);
      setDevice(info);
      setCaptureName(`${info.model}-${new Date().toISOString().slice(0, 10)}`);
      setPairedDeviceCount((prev) => Math.max(1, prev));

      await handleRefreshDump(session, 'all');
      showNotice(`Connected ${info.manufacturer} ${info.model} — recommendations updated.`);
    } catch (err) {
      setConnectionStatus('error');
      setConnectionDetail('');
      setErrorMessage(formatUsbError(err, usbEnv));
    }
  }, [usbEnv, stopStream, handleRefreshDump, showNotice]);

  const handleToggleStream = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;

    if (isStreaming) {
      await stopStream();
      showNotice('Live logcat stream paused.');
      return;
    }

    setErrorMessage(null);
    lineCarryRef.current = '';
    try {
      const controller = await startLogcatStream(
        session.adb,
        filter.buffer,
        (chunk) => {
          const combined = lineCarryRef.current + chunk;
          const lastNl = combined.lastIndexOf('\n');
          if (lastNl === -1) {
            lineCarryRef.current = combined;
            return;
          }
          const complete = combined.slice(0, lastNl);
          lineCarryRef.current = combined.slice(lastNl + 1);

          const parsed = parseLogcatText(complete, {
            defaultBuffer: filter.buffer === 'all' ? 'main' : filter.buffer,
            startId: nextIdRef.current,
            inferBuffer: filter.buffer === 'all',
          });
          if (parsed.entries.length > 0) {
            nextIdRef.current = parsed.nextId;
            setEntries((prev) => {
              const merged = [...prev, ...parsed.entries];
              return merged.length > MAX_IN_MEMORY_LOGS
                ? merged.slice(merged.length - MAX_IN_MEMORY_LOGS)
                : merged;
            });
          }
        },
        (err) => {
          setIsStreaming(false);
          setErrorMessage(formatUsbError(err, usbEnv));
        },
        () => {
          setIsStreaming(false);
        }
      );
      streamRef.current = controller;
      setIsStreaming(true);
      setSource('usb');
      showNotice('Live logcat stream started.');
    } catch (err) {
      setIsStreaming(false);
      setErrorMessage(formatUsbError(err, usbEnv));
    }
  }, [isStreaming, stopStream, filter.buffer, usbEnv, showNotice]);

  const handleRefreshDevice = useCallback(async () => {
    if (!sessionRef.current) return;
    setIsRefreshingDevice(true);
    try {
      const info = await fetchDeviceInfo(sessionRef.current.adb, sessionRef.current.serial);
      setDevice(info);
      showNotice('Device properties updated.');
    } catch (err) {
      setErrorMessage(formatUsbError(err, usbEnv));
    } finally {
      setIsRefreshingDevice(false);
    }
  }, [usbEnv, showNotice]);

  const handleClearDeviceLogcat = useCallback(async () => {
    if (!sessionRef.current) return;
    try {
      await clearDeviceLogcat(sessionRef.current.adb, filter.buffer);
      setEntries([]);
      setSelectedEntryId(null);
      setBookmarkedIds(new Set());
      showNotice('Device logcat buffer cleared.');
    } catch (err) {
      setErrorMessage(formatUsbError(err, usbEnv));
    }
  }, [filter.buffer, usbEnv, showNotice]);

  const importLogText = useCallback(
    (text: string, name: string) => {
      const parsed = parseLogcatText(text, { startId: 1, inferBuffer: true });
      nextIdRef.current = parsed.nextId;
      setEntries(parsed.entries);
      setSource('file');
      setCaptureName(name.replace(/\.(log|txt)$/i, ''));
      if (Object.keys(parsed.props).length > 0) {
        setDevice(buildDeviceInfoFromProps(parsed.props, 'Imported File'));
      } else if (connectionStatus !== 'connected') {
        setDevice(null);
      }
      setFilter(DEFAULT_FILTER);
      setSelectedEntryId(null);
      setBookmarkedIds(new Set());
      setErrorMessage(null);
      setActiveView('logs');
      showNotice(`Imported ${parsed.entries.length} log entries from ${name}.`);
    },
    [connectionStatus, showNotice]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      try {
        await stopStream();
        const text = await file.text();
        importLogText(text, file.name);
      } catch {
        setErrorMessage('Could not read the selected file. Please choose a plain text .log or .txt file.');
      }
    },
    [stopStream, importLogText]
  );

  const handleLoadSample = useCallback(async () => {
    await stopStream();
    const sample = loadSampleEntries();
    nextIdRef.current = sample.length + 1;
    setEntries(sample);
    setDevice(SAMPLE_DEVICE_INFO);
    setSource('sample');
    setCaptureName('sample-pixel-8-pro-logs');
    setFilter(DEFAULT_FILTER);
    setSelectedEntryId(null);
    setBookmarkedIds(new Set());
    setErrorMessage(null);
    setActiveView('logs');
    showNotice('Loaded sample Android 15 system capture.');
  }, [stopStream, showNotice]);

  const handleClearView = useCallback(async () => {
    await stopStream();
    setEntries([]);
    setSelectedEntryId(null);
    setBookmarkedIds(new Set());
    setSource(null);
    if (connectionStatus !== 'connected') {
      setDevice(null);
    }
    setFilter(DEFAULT_FILTER);
  }, [stopStream, connectionStatus]);

  const handleToggleLevel = useCallback((level: LogLevel) => {
    setFilter((prev) => {
      const exists = prev.levels.includes(level);
      const next = exists
        ? prev.levels.filter((l) => l !== level)
        : [...prev.levels, level];
      return {
        ...prev,
        levels: next.length === 0 ? [...ALL_LOG_LEVELS] : next,
      };
    });
  }, []);

  const handleToggleBookmark = useCallback((id: number) => {
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSaveSnapshot = useCallback(
    (name: string) => {
      const rawLog = formatAsRawLog(entries);
      const snap: SavedSnapshot = {
        id: `${Date.now()}`,
        name,
        source: source ?? 'file',
        capturedAt: new Date().toISOString(),
        deviceLabel: device ? `${device.manufacturer} ${device.model}` : 'Imported Log',
        entryCount: entries.length,
        isSample: source === 'sample',
        errorCount: stats.byLevel.E,
        fatalCount: stats.byLevel.F,
        warningCount: stats.byLevel.W,
        rawLog,
        device: device ?? undefined,
      };
      const result = saveSnapshot(snap);
      setSnapshots(result.snapshots);
      showNotice(
        result.truncated
          ? 'Snapshot saved locally (large log trimmed to fit browser storage).'
          : `Snapshot "${name}" saved locally.`
      );
    },
    [entries, source, device, stats.byLevel.E, stats.byLevel.F, stats.byLevel.W, showNotice]
  );

  const handleLoadSnapshot = useCallback(
    async (snap: SavedSnapshot) => {
      await stopStream();
      const parsed = parseLogcatText(snap.rawLog, { startId: 1, inferBuffer: true });
      nextIdRef.current = parsed.nextId;
      setEntries(parsed.entries);
      setSource(snap.source);
      setCaptureName(snap.name);
      setDevice(snap.device ?? null);
      setFilter(DEFAULT_FILTER);
      setSelectedEntryId(null);
      setBookmarkedIds(new Set());
      setActiveView('logs');
      showNotice(`Opened snapshot "${snap.name}".`);
    },
    [stopStream, showNotice]
  );

  const handleDeleteSnapshot = useCallback((id: string) => {
    setSnapshots(deleteSnapshot(id));
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void handleFileSelected(file);
    },
    [handleFileSelected]
  );

  return (
    <div
      className="flex h-dvh w-full overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".log,.txt,text/plain"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFileSelected(file);
          e.target.value = '';
        }}
      />

      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        activeBuffer={filter.buffer}
        onSelectBuffer={(buffer) => setFilter((prev) => ({ ...prev, buffer }))}
        stats={stats}
        hasLogs={entries.length > 0}
        snapshotCount={snapshots.length}
        connectionStatus={connectionStatus}
        device={device}
        source={source}
        onConnectUsb={handleConnectUsb}
        onDisconnectUsb={handleDisconnectUsb}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="h-14 px-4 md:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 whitespace-nowrap">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {VIEW_TITLES[activeView]}
              </span>
              {activeView === 'logs' && source === 'sample' && entries.length > 0 && (
                <>
                  <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                  <span className="hidden sm:inline text-xs text-amber-700 dark:text-amber-400 font-medium">
                    Sample data
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <FileUp className="w-3.5 h-3.5" />
              Import File
            </button>

            {entries.length > 0 ? (
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Logs
              </button>
            ) : activeView !== 'logs' ? (
              <button
                type="button"
                onClick={handleConnectUsb}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Usb className="w-3.5 h-3.5" />
                Connect USB-C
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {notice && (
          <div
            role="status"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg pointer-events-none"
          >
            {notice}
          </div>
        )}

        <main className="flex-1 min-h-0 flex flex-col overflow-hidden relative">
          {dragActive && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-teal-700/10 dark:bg-teal-500/10 border-2 border-dashed border-teal-600 backdrop-blur-[1px] pointer-events-none">
              <div className="px-5 py-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100 shadow-sm">
                Drop a .log or .txt file to import Android system logs
              </div>
            </div>
          )}

          {activeView === 'logs' && (
            entries.length === 0 ? (
              <EmptyWorkspace
                usbEnv={usbEnv}
                connectionStatus={connectionStatus}
                connectionDetail={connectionDetail}
                errorMessage={errorMessage}
                onConnectUsb={handleConnectUsb}
                onTriggerImport={() => fileInputRef.current?.click()}
                onLoadSample={handleLoadSample}
                onOpenCli={() => setActiveView('commands')}
              />
            ) : (
              <div className="flex-1 min-h-0 flex flex-col">
                <LogToolbar
                  filter={filter}
                  onChangeFilter={(patch) => setFilter((prev) => ({ ...prev, ...patch }))}
                  onToggleLevel={handleToggleLevel}
                  onResetFilters={() => setFilter({ ...DEFAULT_FILTER, buffer: 'all' })}
                  regexError={regexError}
                  topTags={topTags}
                  totalCount={entries.length}
                  filteredCount={filteredEntries.length}
                  bookmarkCount={bookmarkedIds.size}
                  isUsbConnected={connectionStatus === 'connected'}
                  isStreaming={isStreaming}
                  onToggleStream={handleToggleStream}
                  onRefreshDump={() => handleRefreshDump()}
                  isLoadingDump={isLoadingDump}
                  onClearView={handleClearView}
                />
                {errorMessage && (
                  <div
                    role="alert"
                    className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-200 shrink-0"
                  >
                    {errorMessage}
                  </div>
                )}
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                  <LogTable
                    entries={filteredEntries}
                    selectedId={selectedEntryId}
                    bookmarkedIds={bookmarkedIds}
                    onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
                    onToggleBookmark={handleToggleBookmark}
                    onResetFilters={() => setFilter({ ...DEFAULT_FILTER, buffer: 'all' })}
                  />
                  {selectedEntry && (
                    <LogInspector
                      entry={selectedEntry}
                      isBookmarked={bookmarkedIds.has(selectedEntry.id)}
                      onToggleBookmark={handleToggleBookmark}
                      onFilterByTag={(tag) => setFilter((prev) => ({ ...prev, tag }))}
                      onFilterByPid={(pid) => setFilter((prev) => ({ ...prev, pid }))}
                      onClose={() => setSelectedEntryId(null)}
                    />
                  )}
                </div>
              </div>
            )
          )}

          {activeView === 'device' && (
            <DeviceView
              device={device}
              connectionStatus={connectionStatus}
              usbEnv={usbEnv}
              errorMessage={errorMessage}
              onConnectUsb={handleConnectUsb}
              onDisconnectUsb={handleDisconnectUsb}
              onRefreshDevice={handleRefreshDevice}
              onClearDeviceLogcat={handleClearDeviceLogcat}
              isRefreshing={isRefreshingDevice}
            />
          )}

          {activeView === 'commands' && (
            <CliCommandsView onTriggerImport={() => fileInputRef.current?.click()} />
          )}

          {activeView === 'snapshots' && (
            <SnapshotsView
              snapshots={snapshots}
              onLoadSnapshot={handleLoadSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onGoToLogs={() => setActiveView('logs')}
            />
          )}

          {activeView === 'guide' && (
            <GuideView
              device={device}
              connectionStatus={connectionStatus}
              usbEnv={usbEnv}
              errorMessage={errorMessage}
              hasLogs={entries.length > 0}
              pairedDeviceCount={pairedDeviceCount}
              connectedBlueprint={connectedBlueprint}
              onConnectUsb={handleConnectUsb}
              onTriggerImport={() => fileInputRef.current?.click()}
              onSelectPresetDevice={handleSelectPresetDevice}
              onOpenPixelOs={() => setActiveView('pixelos')}
              onOpenLunaris={() => setActiveView('lunaris')}
              onOpenLogs={() => setActiveView('logs')}
              onApplyAiBlueprint={handleApplyAiBlueprint}
            />
          )}

          {activeView === 'pixelos' && (
            <PixelOsView
              onOpenLogs={() => setActiveView('logs')}
              connectedBlueprint={connectedBlueprint}
              onClearBlueprint={() => setConnectedBlueprint(null)}
              onOpenGuide={() => setActiveView('guide')}
            />
          )}

          {activeView === 'lunaris' && (
            <LunarisView
              device={device}
              connectionStatus={connectionStatus}
              onConnectUsb={handleConnectUsb}
            />
          )}

          {activeView === 'desktop' && <WindowsAppView />}
        </main>
      </div>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        allEntries={entries}
        filteredEntries={filteredEntries}
        captureName={captureName}
        device={device}
        onSaveSnapshot={handleSaveSnapshot}
      />
    </div>
  );
}
