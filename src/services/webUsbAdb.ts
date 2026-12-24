import { Adb, AdbDaemonTransport } from '@yume-chan/adb';
import AdbWebCredentialStore from '@yume-chan/adb-credential-web';
import { AdbDaemonWebUsbDevice, AdbDaemonWebUsbDeviceManager } from '@yume-chan/adb-daemon-webusb';
import type { ConnectionStatus, DeviceInfo, LogBuffer, WebUsbEnvironment } from '../types/logs';
import { buildDeviceInfoFromProps } from '../utils/logcatParser';

export interface ActiveAdbSession {
  adb: Adb;
  serial: string;
  deviceName: string;
  close: () => Promise<void>;
}

export interface StreamController {
  stop: () => Promise<void>;
}

export function detectWebUsbEnvironment(): WebUsbEnvironment {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      secureContext: false,
      inIframe: false,
      browserHint: 'Unknown',
      reason: 'Browser APIs are not available in this environment.',
    };
  }

  const secureContext = window.isSecureContext;
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }

  const ua = navigator.userAgent;
  let browserHint = 'Unsupported browser';
  if (/Edg\//.test(ua)) browserHint = 'Microsoft Edge';
  else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) browserHint = 'Google Chrome';
  else if (/Firefox\//.test(ua)) browserHint = 'Mozilla Firefox';
  else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) browserHint = 'Safari';

  const hasUsb = Boolean(AdbDaemonWebUsbDeviceManager.BROWSER);

  if (!secureContext) {
    return {
      supported: false,
      secureContext,
      inIframe,
      browserHint,
      reason: 'WebUSB requires a secure HTTPS or localhost connection.',
    };
  }

  if (!hasUsb) {
    return {
      supported: false,
      secureContext,
      inIframe,
      browserHint,
      reason: `${browserHint} does not expose WebUSB. Open this app in Chrome, Edge, or Brave on desktop or Android.`,
    };
  }

  return {
    supported: true,
    secureContext,
    inIframe,
    browserHint,
  };
}

export function formatUsbError(err: unknown, env: WebUsbEnvironment): string {
  if (err instanceof AdbDaemonWebUsbDevice.DeviceBusyError) {
    return 'The USB interface is currently claimed by another program (usually the desktop ADB server). Run "adb kill-server" in your terminal, then try connecting again.';
  }

  if (err instanceof DOMException) {
    if (err.name === 'NotFoundError') {
      return 'No device was selected in the USB picker. Ensure your Android phone is connected with a data-capable USB-C cable and USB Debugging is enabled.';
    }
    if (err.name === 'SecurityError') {
      if (env.inIframe) {
        return 'USB access is blocked inside this embedded preview frame. Open the app in its own standalone Chrome or Edge tab, then click Connect USB-C Device.';
      }
      return 'Browser security policy denied WebUSB access. Make sure you are on HTTPS or localhost in a top-level tab.';
    }
    if (err.name === 'NetworkError') {
      return 'Could not open the USB interface. Unplug and reconnect the USB-C cable, ensure File Transfer mode is selected, and make sure desktop ADB is stopped ("adb kill-server").';
    }
  }

  if (err instanceof Error) {
    const msg = err.message || '';
    if (msg.toLowerCase().includes('disallowed by permissions policy')) {
      return 'USB access is blocked inside this embedded preview frame. Open the app in a standalone Chrome or Edge tab to connect directly over USB-C.';
    }
    if (msg.toLowerCase().includes('claimed') || msg.toLowerCase().includes('busy')) {
      return 'USB device is busy. Run "adb kill-server" in your terminal to release it from desktop ADB, then try again.';
    }
    return msg;
  }

  return 'Failed to connect to the Android device over USB-C.';
}

export async function connectAndroidDevice(
  onStatus: (status: ConnectionStatus, detail?: string) => void
): Promise<ActiveAdbSession> {
  const manager = AdbDaemonWebUsbDeviceManager.BROWSER;
  if (!manager) {
    throw new Error('WebUSB is not supported in this browser. Use Chrome or Edge on HTTPS/localhost.');
  }

  onStatus('requesting', 'Select your Android device in the browser USB prompt.');
  const device = await manager.requestDevice();
  if (!device) {
    throw new DOMException('No device selected', 'NotFoundError');
  }

  onStatus('connecting', `Opening USB interface for ${device.name || device.serial}...`);
  const connection = await device.connect();

  onStatus(
    'authorizing',
    'Unlock your phone and tap "Allow" on the "Allow USB debugging?" prompt.'
  );
  const credentialStore = new AdbWebCredentialStore('LogBridge');
  const transport = await AdbDaemonTransport.authenticate({
    serial: device.serial,
    connection,
    credentialStore,
  });

  const adb = new Adb(transport);
  onStatus('connected', `Connected to ${device.name || device.serial}`);

  return {
    adb,
    serial: device.serial,
    deviceName: device.name || device.serial,
    close: async () => {
      try {
        await adb.close();
      } catch {
        // Ignore close errors if cable was already unplugged
      }
    },
  };
}

export async function getPairedAndroidDevices(): Promise<AdbDaemonWebUsbDevice[]> {
  const manager = AdbDaemonWebUsbDeviceManager.BROWSER;
  if (!manager) return [];
  try {
    return await manager.getDevices();
  } catch {
    return [];
  }
}

export async function connectPairedAndroidDevice(
  device: AdbDaemonWebUsbDevice,
  onStatus: (status: ConnectionStatus, detail?: string) => void
): Promise<ActiveAdbSession> {
  onStatus('connecting', `Reconnecting to ${device.name || device.serial}...`);
  const connection = await device.connect();

  onStatus(
    'authorizing',
    'Unlock your phone and tap "Allow" if prompted for USB debugging.'
  );
  const credentialStore = new AdbWebCredentialStore('LogBridge');
  const transport = await AdbDaemonTransport.authenticate({
    serial: device.serial,
    connection,
    credentialStore,
  });

  const adb = new Adb(transport);
  onStatus('connected', `Connected to ${device.name || device.serial}`);

  return {
    adb,
    serial: device.serial,
    deviceName: device.name || device.serial,
    close: async () => {
      try {
        await adb.close();
      } catch {
        // Ignore close errors
      }
    },
  };
}

interface UsbEventTarget {
  addEventListener: (type: 'connect' | 'disconnect', listener: () => void) => void;
  removeEventListener: (type: 'connect' | 'disconnect', listener: () => void) => void;
}

export function subscribeUsbHotplug(
  onConnect: () => void,
  onDisconnect: () => void
): () => void {
  if (typeof navigator === 'undefined') {
    return () => {};
  }
  const usb = (navigator as Navigator & { usb?: UsbEventTarget }).usb;
  if (!usb || typeof usb.addEventListener !== 'function') {
    return () => {};
  }
  try {
    usb.addEventListener('connect', onConnect);
    usb.addEventListener('disconnect', onDisconnect);
    return () => {
      usb.removeEventListener('connect', onConnect);
      usb.removeEventListener('disconnect', onDisconnect);
    };
  } catch {
    return () => {};
  }
}

export async function runShellText(adb: Adb, command: string): Promise<string> {
  if (adb.subprocess.shellProtocol) {
    const result = await adb.subprocess.shellProtocol.spawnWaitText(command);
    return result.stdout || result.stderr || '';
  }
  return adb.subprocess.noneProtocol.spawnWaitText(command);
}

export async function fetchDeviceInfo(adb: Adb, serial: string): Promise<DeviceInfo> {
  const [getpropOut, batteryOut, memOut, uptimeOut, dfOut] = await Promise.allSettled([
    runShellText(adb, 'getprop'),
    runShellText(adb, 'dumpsys battery'),
    runShellText(adb, 'cat /proc/meminfo'),
    runShellText(adb, 'uptime -p'),
    runShellText(adb, 'df -h /data'),
  ]);

  const props: Record<string, string> = {};
  if (getpropOut.status === 'fulfilled') {
    for (const line of getpropOut.value.split(/\r?\n/)) {
      const m = line.match(/^\[([^\]]+)\]:\s*\[(.*)\]$/);
      if (m) props[m[1]] = m[2];
    }
  }

  const extras: Partial<DeviceInfo> = {};

  if (batteryOut.status === 'fulfilled') {
    const levelMatch = batteryOut.value.match(/level:\s*(\d+)/i);
    if (levelMatch) extras.batteryLevel = `${levelMatch[1]}%`;
    const statusMatch = batteryOut.value.match(/status:\s*(\d+)/i);
    if (statusMatch) {
      const map: Record<string, string> = {
        '2': 'Charging',
        '3': 'Discharging',
        '4': 'Not charging',
        '5': 'Full',
      };
      extras.batteryStatus = map[statusMatch[1]] ?? 'Unknown';
    }
  }

  if (memOut.status === 'fulfilled') {
    const totalMatch = memOut.value.match(/MemTotal:\s*(\d+)\s*kB/i);
    const availMatch = memOut.value.match(/MemAvailable:\s*(\d+)\s*kB/i);
    if (totalMatch) {
      extras.memoryTotal = `${(Number(totalMatch[1]) / (1024 * 1024)).toFixed(1)} GB`;
    }
    if (availMatch) {
      extras.memoryAvailable = `${(Number(availMatch[1]) / (1024 * 1024)).toFixed(1)} GB`;
    }
  }

  if (uptimeOut.status === 'fulfilled') {
    const clean = uptimeOut.value.trim().replace(/^up\s+/i, '');
    if (clean) extras.uptime = clean;
  }

  if (dfOut.status === 'fulfilled') {
    const lines = dfOut.value.trim().split(/\r?\n/);
    if (lines.length >= 2) {
      const cols = lines[1].trim().split(/\s+/);
      if (cols.length >= 4) {
        extras.storageInfo = `${cols[2]} / ${cols[1]} used (${cols[3]} free)`;
      }
    }
  }

  return buildDeviceInfoFromProps(props, serial, extras);
}

export async function dumpLogcat(
  adb: Adb,
  buffer: LogBuffer,
  maxLines = 2500
): Promise<string> {
  const bufFlags =
    buffer === 'all' ? '-b main -b system -b crash -b events -b radio' : `-b ${buffer}`;
  const tailFlag = maxLines > 0 ? `-t ${maxLines}` : '';
  const cmd = `logcat -d -v threadtime ${bufFlags} ${tailFlag}`.replace(/\s+/g, ' ').trim();
  return runShellText(adb, cmd);
}

export async function clearDeviceLogcat(adb: Adb, buffer: LogBuffer): Promise<void> {
  const bufFlag = buffer === 'all' ? '-b all' : `-b ${buffer}`;
  await runShellText(adb, `logcat ${bufFlag} -c`);
}

export async function startLogcatStream(
  adb: Adb,
  buffer: LogBuffer,
  onChunk: (text: string) => void,
  onError: (err: unknown) => void,
  onClose?: () => void
): Promise<StreamController> {
  const bufFlags =
    buffer === 'all' ? '-b main -b system -b crash -b events -b radio' : `-b ${buffer}`;
  const cmd = `logcat -v threadtime ${bufFlags} -T 150`;

  let stopped = false;
  const decoder = new TextDecoder();

  let processHandle: { kill: () => unknown } | null = null;
  let readerHandle: ReadableStreamDefaultReader<Uint8Array> | null = null;

  try {
    if (adb.subprocess.shellProtocol) {
      const proc = await adb.subprocess.shellProtocol.spawn(cmd);
      processHandle = proc;
      readerHandle = proc.stdout.getReader() as unknown as ReadableStreamDefaultReader<Uint8Array>;
    } else {
      const proc = await adb.subprocess.noneProtocol.spawn(cmd);
      processHandle = proc;
      readerHandle = proc.output.getReader() as unknown as ReadableStreamDefaultReader<Uint8Array>;
    }

    (async () => {
      try {
        while (!stopped && readerHandle) {
          const { done, value } = await readerHandle.read();
          if (done) break;
          if (value && value.byteLength > 0) {
            onChunk(decoder.decode(value, { stream: true }));
          }
        }
      } catch (err) {
        if (!stopped) onError(err);
      } finally {
        if (onClose) onClose();
      }
    })();
  } catch (err) {
    onError(err);
    throw err;
  }

  return {
    stop: async () => {
      stopped = true;
      try {
        await readerHandle?.cancel();
      } catch {
        // Ignore
      }
      try {
        await processHandle?.kill();
      } catch {
        // Ignore
      }
    },
  };
}
