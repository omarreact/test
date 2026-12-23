import { AlertCircle, ArrowUpRight, FileUp, Play, Terminal, Usb } from 'lucide-react';
import type { ConnectionStatus, WebUsbEnvironment } from '../types/logs';

interface EmptyWorkspaceProps {
  usbEnv: WebUsbEnvironment;
  connectionStatus: ConnectionStatus;
  connectionDetail: string;
  errorMessage: string | null;
  onConnectUsb: () => void;
  onTriggerImport: () => void;
  onLoadSample: () => void;
  onOpenCli: () => void;
}

export function EmptyWorkspace({
  usbEnv,
  connectionStatus,
  connectionDetail,
  errorMessage,
  onConnectUsb,
  onTriggerImport,
  onLoadSample,
  onOpenCli,
}: EmptyWorkspaceProps) {
  const isConnecting =
    connectionStatus === 'requesting' ||
    connectionStatus === 'connecting' ||
    connectionStatus === 'authorizing';

  return (
    <div className="h-full overflow-y-auto px-6 py-10 md:px-10 md:py-12">
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="space-y-3 max-w-2xl">
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            Read and export Android system logs over USB-C
          </h1>
          <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Connect directly to your Android phone from a Chromium browser using WebUSB ADB,
            import an existing logcat or bugreport file, or copy a single terminal command to dump
            logs locally. All parsing and export stay in your browser.
          </p>
        </div>

        {(errorMessage || isConnecting) && (
          <div
            role={errorMessage ? 'alert' : 'status'}
            className={`rounded-lg border px-4 py-3 text-sm flex items-start gap-3 ${
              errorMessage
                ? 'border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-800 dark:text-red-200'
                : 'border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-100'
            }`}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <div className="font-medium">
                {errorMessage ? 'Could not establish USB-C connection' : 'Waiting on device authorization'}
              </div>
              <p className="text-xs leading-relaxed opacity-90">
                {errorMessage || connectionDetail}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          <section className="flex flex-col justify-between p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center">
                <Usb className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Connect USB-C Device
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Stream live logcat buffers and read device properties directly via WebUSB and ADB
                authorization.
              </p>
            </div>
            <div className="pt-6 space-y-2.5">
              <button
                type="button"
                onClick={onConnectUsb}
                disabled={isConnecting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <Usb className="w-4 h-4" />
                {isConnecting ? 'Authorizing...' : 'Connect Device'}
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug min-h-[2.25rem]">
                {!usbEnv.supported
                  ? usbEnv.reason
                  : usbEnv.inIframe
                    ? 'Preview frame detected. If USB is blocked, open this app in a new Chrome or Edge tab.'
                    : `${usbEnv.browserHint} · WebUSB available`}
              </p>
            </div>
          </section>

          <section className="flex flex-col justify-between p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                <FileUp className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Import Log File
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Drop or open a saved logcat dump or bugreport text file to filter errors and export
                clean reports.
              </p>
            </div>
            <div className="pt-6 space-y-2.5">
              <button
                type="button"
                onClick={onTriggerImport}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <FileUp className="w-4 h-4" />
                Choose File
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug min-h-[2.25rem]">
                Supports threadtime, time, brief, tag, and bugreport formats (.log, .txt).
              </p>
            </div>
          </section>

          <section className="flex flex-col justify-between p-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                <Terminal className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Terminal Command
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Already have Android Platform Tools installed? Build a tailored adb logcat export
                command and import the output.
              </p>
            </div>
            <div className="pt-6 space-y-2.5">
              <button
                type="button"
                onClick={onOpenCli}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Terminal className="w-4 h-4" />
                Build Command
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug min-h-[2.25rem]">
                Works on macOS, Linux, and Windows PowerShell.
              </p>
            </div>
          </section>
        </div>

        <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Before connecting over USB-C
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
              Enable Developer Options and USB Debugging on your Android device, use a data-capable
              cable, and run <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-800 dark:text-slate-200">adb kill-server</code> if
              desktop ADB is already holding the USB interface.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onLoadSample}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Explore Sample Logs
            </button>
            {usbEnv.inIframe && (
              <a
                href={typeof window !== 'undefined' ? window.location.href : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Open standalone tab
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
