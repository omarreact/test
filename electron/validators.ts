import type { DesktopDeviceRecord, RebootTarget, SafeFlashPartition } from '../src/types/desktop';

const SERIAL_RE = /^[A-Za-z0-9._:-]{1,64}$/;
const ALLOWED_BUFFERS = new Set(['all', 'main', 'system', 'crash', 'events', 'radio']);
const ALLOWED_REBOOT_TARGETS = new Set<RebootTarget>(['system', 'bootloader', 'fastboot', 'recovery', 'sideload']);
const ALLOWED_PARTITIONS = new Set<SafeFlashPartition>([
  'vbmeta',
  'vbmeta_system',
  'vbmeta_vendor',
  'system',
  'boot',
  'dtbo',
  'recovery',
]);
const ALLOWED_SHELL_PREFIXES = [
  'getprop',
  'dumpsys battery',
  'cat /proc/meminfo',
  'uptime -p',
  'df -h /data',
  'ls -l /dev/block/by-name',
];

export function isValidSerial(serial: string): boolean {
  return SERIAL_RE.test(serial.trim());
}

export function isValidBuffer(buffer: string): boolean {
  return ALLOWED_BUFFERS.has(buffer);
}

export function isAllowedShellCommand(command: string): boolean {
  const trimmed = command.trim();
  return ALLOWED_SHELL_PREFIXES.includes(trimmed);
}

export function isValidRebootTarget(target: string): target is RebootTarget {
  return ALLOWED_REBOOT_TARGETS.has(target as RebootTarget);
}

export function isSafeFlashPartition(partition: string): partition is SafeFlashPartition {
  return ALLOWED_PARTITIONS.has(partition as SafeFlashPartition);
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidImagePath(filePath: string): boolean {
  const lower = filePath.trim().toLowerCase();
  if (!lower || lower.includes('\0')) return false;
  return lower.endsWith('.img') || lower.endsWith('.zip') || lower.endsWith('.bin');
}

export function parseAdbDevicesOutput(stdout: string): DesktopDeviceRecord[] {
  const records: DesktopDeviceRecord[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('List of devices') || line.startsWith('* daemon')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const serial = parts[0];
    const stateRaw = parts[1].toLowerCase();
    const state: DesktopDeviceRecord['state'] =
      stateRaw === 'device' ||
      stateRaw === 'unauthorized' ||
      stateRaw === 'offline' ||
      stateRaw === 'recovery' ||
      stateRaw === 'sideload'
        ? stateRaw
        : 'unknown';

    const record: DesktopDeviceRecord = { serial, state, transport: 'adb' };
    for (let i = 2; i < parts.length; i++) {
      const [k, v] = parts[i].split(':');
      if (k === 'model' && v) record.model = v.replace(/_/g, ' ');
      else if (k === 'product' && v) record.product = v;
      else if (k === 'device' && v) record.device = v;
    }
    records.push(record);
  }
  return records;
}

export function parseFastbootDevicesOutput(stdout: string): DesktopDeviceRecord[] {
  const records: DesktopDeviceRecord[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const stateRaw = parts[1].toLowerCase();
    const state: DesktopDeviceRecord['state'] =
      stateRaw === 'fastbootd' ? 'fastboot' : stateRaw === 'fastboot' ? 'bootloader' : 'unknown';
    records.push({
      serial: parts[0],
      state,
      transport: 'fastboot',
      model: stateRaw === 'fastbootd' ? 'FastbootD Device' : 'Bootloader Device',
    });
  }
  return records;
}

export function buildLogcatArgs(serial: string, buffer: string, maxLines: number): string[] {
  if (!isValidSerial(serial)) throw new Error('Invalid device serial.');
  if (!isValidBuffer(buffer)) throw new Error('Invalid logcat buffer.');
  const args = ['-s', serial, 'logcat', '-d', '-v', 'threadtime'];
  if (buffer === 'all') {
    args.push('-b', 'main', '-b', 'system', '-b', 'crash', '-b', 'events', '-b', 'radio');
  } else {
    args.push('-b', buffer);
  }
  const safeMax = Number.isFinite(maxLines) ? Math.max(0, Math.min(50000, Math.floor(maxLines))) : 3000;
  if (safeMax > 0) {
    args.push('-t', String(safeMax));
  }
  return args;
}

export function buildFastbootFlashArgs(params: {
  serial: string;
  partition: string;
  imagePath: string;
  disableVerity?: boolean;
  disableVerification?: boolean;
}): string[] {
  if (!isValidSerial(params.serial)) throw new Error('Invalid device serial.');
  if (!isSafeFlashPartition(params.partition)) {
    throw new Error(`Refusing to flash restricted partition "${params.partition}".`);
  }
  if (!isValidImagePath(params.imagePath)) {
    throw new Error('Select a valid .img, .bin, or .zip file.');
  }
  const args = ['-s', params.serial];
  if (params.partition === 'vbmeta') {
    if (params.disableVerity) args.push('--disable-verity');
    if (params.disableVerification) args.push('--disable-verification');
  }
  args.push('flash', params.partition, params.imagePath);
  return args;
}
