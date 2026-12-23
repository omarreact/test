import { RefreshCw, Smartphone, Trash2, Usb, Unplug } from 'lucide-react';
import type { ConnectionStatus, DeviceInfo, WebUsbEnvironment } from '../types/logs';

interface DeviceViewProps {
  device: DeviceInfo | null;
  connectionStatus: ConnectionStatus;
  usbEnv: WebUsbEnvironment;
  errorMessage: string | null;
  onConnectUsb: () => void;
  onDisconnectUsb: () => void;
  onRefreshDevice: () => void;
  onClearDeviceLogcat: () => void;
  isRefreshing: boolean;
}

const SETUP_STEPS = [
  {
    step: '01. Use a data-capable USB-C cable',
    detail: 'Charge-only cables cannot carry ADB traffic. Plug directly into your computer instead of an unpowered hub.',
  },
  {
    step: '02. Enable Developer Options & USB Debugging',
    detail: 'Open Settings → About phone, tap Build number 7 times, then open System → Developer options and enable USB debugging.',
  },
  {
    step: '03. Set USB preference to File Transfer',
    detail: 'Pull down the notification shade on your phone, tap the USB notification, and select File Transfer (MTP).',
  },
  {
    step: '04. Release any running desktop ADB server',
    detail: 'Only one process can claim the USB interface. If adb is running in your terminal, execute "adb kill-server" first.',
  },
  {
    step: '05. Approve the RSA authorization prompt',
    detail: 'When clicking Connect, unlock your Android screen and tap Allow on the "Allow USB debugging?" dialog.',
  },
];

export function DeviceView({
  device,
  connectionStatus,
  usbEnv,
  errorMessage,
  onConnectUsb,
  onDisconnectUsb,
  onRefreshDevice,
  onClearDeviceLogcat,
  isRefreshing,
}: DeviceViewProps) {
  const isConnected = connectionStatus === 'connected';
  const isConnecting =
    connectionStatus === 'requesting' ||
    connectionStatus === 'connecting' ||
    connectionStatus === 'authorizing';

  const specs = device
    ? [
        { label: 'Manufacturer', value: device.manufacturer },
        { label: 'Model', value: device.model },
        { label: 'Serial', value: device.serial, mono: true },
        { label: 'Android Version', value: `${device.androidVersion} (API ${device.sdkVersion})`, mono: true },
        { label: 'Build ID', value: device.buildId, mono: true },
        { label: 'Security Patch', value: device.securityPatch || '—', mono: true },
        { label: 'CPU ABI', value: device.abi || '—', mono: true },
        { label: 'Device Codename', value: device.device || '—', mono: true },
        {
          label: 'Battery',
          value: device.batteryLevel
            ? `${device.batteryLevel}${device.batteryStatus ? ` · ${device.batteryStatus}` : ''}`
            : '—',
        },
        {
          label: 'Memory',
          value: device.memoryTotal
            ? `${device.memoryAvailable || '—'} free / ${device.memoryTotal}`
            : '—',
          mono: true,
        },
        { label: 'Data Storage', value: device.storageInfo || '—', mono: true },
        { label: 'Uptime', value: device.uptime || '—' },
      ]
    : [];

  return (
    <div className="h-full overflow-y-auto px-6 py-8 md:px-10">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              {device ? `${device.manufacturer} ${device.model}` : 'Android Device Connection'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isConnected
                ? 'Live WebUSB ADB session active over USB-C.'
                : device?.isSample
                  ? 'Showing properties from the loaded sample capture (not a live USB device).'
                  : device
                    ? 'Showing properties extracted from your imported log file.'
                    : 'No Android device is currently connected over WebUSB.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isConnected ? (
              <>
                <button
                  type="button"
                  onClick={onRefreshDevice}
                  disabled={isRefreshing}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                  Refresh Specs
                </button>
                <button
                  type="button"
                  onClick={onDisconnectUsb}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onConnectUsb}
                disabled={isConnecting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white disabled:opacity-60 whitespace-nowrap"
              >
                <Usb className="w-3.5 h-3.5" />
                {isConnecting ? 'Connecting...' : 'Connect USB-C Device'}
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-200"
          >
            {errorMessage}
          </div>
        )}

        {device ? (
          <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Smartphone className="w-4 h-4 text-slate-500" />
                Hardware & OS Properties
              </div>
              {isConnected && (
                <button
                  type="button"
                  onClick={onClearDeviceLogcat}
                  className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Device Ring Buffer
                </button>
              )}
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-slate-100 dark:bg-slate-800">
              {specs.map((item) => (
                <div key={item.label} className="bg-white dark:bg-slate-900 p-4">
                  <dt className="text-xs text-slate-500 dark:text-slate-400">{item.label}</dt>
                  <dd
                    className={`mt-1 text-sm font-medium text-slate-900 dark:text-slate-100 break-words ${
                      item.mono ? 'font-mono text-xs tabular-nums' : ''
                    }`}
                  >
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : (
          <section className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Browser WebUSB Compatibility
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Detected browser: <strong className="text-slate-900 dark:text-slate-100">{usbEnv.browserHint}</strong>
              {' · '}
              {usbEnv.supported ? 'WebUSB API available' : usbEnv.reason}
              {usbEnv.inIframe ? ' · Running inside an embedded preview frame.' : ''}
            </p>
          </section>
        )}

        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            USB-C Connection Checklist
          </h2>
          <ol className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
            {SETUP_STEPS.map((item) => (
              <li key={item.step} className="py-4 grid grid-cols-1 md:grid-cols-3 gap-2">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {item.step}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 md:col-span-2 leading-relaxed">
                  {item.detail}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
