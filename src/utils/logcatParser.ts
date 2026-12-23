import type { DeviceInfo, LogBuffer, LogEntry, LogFilter, LogLevel, LogStats, TagCount } from '../types/logs';

export const ALL_LOG_LEVELS: LogLevel[] = ['V', 'D', 'I', 'W', 'E', 'F'];

export const LOG_LEVEL_LABELS: Record<LogLevel, string> = {
  V: 'Verbose',
  D: 'Debug',
  I: 'Info',
  W: 'Warning',
  E: 'Error',
  F: 'Fatal',
};

export const LOG_LEVEL_ORDER: Record<LogLevel, number> = {
  V: 0,
  D: 1,
  I: 2,
  W: 3,
  E: 4,
  F: 5,
};

const VALID_LEVELS = new Set<string>(['V', 'D', 'I', 'W', 'E', 'F', 'A']);

function normalizeLevel(raw: string): LogLevel {
  const upper = raw.toUpperCase();
  if (upper === 'A') return 'F';
  if (VALID_LEVELS.has(upper)) return upper as LogLevel;
  return 'I';
}

// Standard Android `logcat -v threadtime`:
// 12-23 12:41:08.412  1482  1509 E ActivityManager: Message
// Also supports optional year prefix `2026-12-23 12:41:08.412` and optional UID column.
const THREADTIME_RE =
  /^(?:(\d{4}-)?(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}))\s+(?:\S+\s+)?(\d+)\s+(\d+)\s+([VDIWEFA])\s+(.+?)\s*:\s?(.*)$/;

// `logcat -v time`:
// 12-23 12:41:08.412 E/ActivityManager( 1482): Message
const TIME_RE =
  /^(?:(\d{4}-)?(\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d{3}))\s+([VDIWEFA])\/([^(]+?)\(\s*(\d+)\s*\):\s?(.*)$/;

// `logcat -v brief`:
// E/ActivityManager( 1482): Message
const BRIEF_RE = /^([VDIWEFA])\/([^(]+?)\(\s*(\d+)\s*\):\s?(.*)$/;

// `logcat -v tag`:
// E/ActivityManager: Message
const TAG_RE = /^([VDIWEFA])\/([^:]+?):\s?(.*)$/;

// `logcat -v process`:
// E( 1482) Message  (ActivityManager)
const PROCESS_RE = /^([VDIWEFA])\(\s*(\d+)\s*\)\s?(.*)$/;

// Bugreport section headers
const SECTION_HEADER_RE = /^-{3,}\s+(.+?)\s+-{3,}$/;

function detectBufferFromHeader(header: string): Exclude<LogBuffer, 'all'> | null {
  const lower = header.toLowerCase();
  if (lower.includes('crash log') || lower.includes('-b crash')) return 'crash';
  if (lower.includes('system log') || lower.includes('-b system')) return 'system';
  if (lower.includes('radio log') || lower.includes('-b radio')) return 'radio';
  if (lower.includes('event log') || lower.includes('events log') || lower.includes('-b events')) return 'events';
  if (lower.includes('main log') || lower.includes('-b main')) return 'main';
  return null;
}

function inferBufferFromTag(tag: string, defaultBuffer: Exclude<LogBuffer, 'all'>): Exclude<LogBuffer, 'all'> {
  if (defaultBuffer !== 'main') return defaultBuffer;
  const lower = tag.toLowerCase();
  if (lower === 'androidruntime' || lower === 'debug' || lower === 'libc') return 'crash';
  if (
    lower === 'ril' ||
    lower === 'rilj' ||
    lower === 'telephony' ||
    lower === 'telephonymanager' ||
    lower === 'telephonyregistry' ||
    lower === 'gsmcdmaphone'
  ) {
    return 'radio';
  }
  if (
    lower === 'am_anr' ||
    lower === 'am_proc_start' ||
    lower === 'am_crash' ||
    lower === 'wm_on_resume_called' ||
    lower === 'power_screen_state' ||
    lower === 'battery_level'
  ) {
    return 'events';
  }
  if (
    lower === 'activitymanager' ||
    lower === 'packagemanager' ||
    lower === 'windowmanager' ||
    lower === 'systemserver' ||
    lower === 'powermanagerservice' ||
    lower === 'batteryservice' ||
    lower === 'thermalservice' ||
    lower === 'connectivityservice' ||
    lower === 'notificationservice'
  ) {
    return 'system';
  }
  return defaultBuffer;
}

const PROPERTY_LINE_RE = /^\[([^\]]+)\]:\s*\[(.*)\]$/;

export interface ParseLogOptions {
  defaultBuffer?: Exclude<LogBuffer, 'all'>;
  startId?: number;
  inferBuffer?: boolean;
}

export interface ParseLogResult {
  entries: LogEntry[];
  props: Record<string, string>;
  nextId: number;
}

export function parseLogcatText(text: string, options: ParseLogOptions = {}): ParseLogResult {
  const defaultBuffer = options.defaultBuffer ?? 'main';
  const inferBuffer = options.inferBuffer ?? true;
  let currentBuffer: Exclude<LogBuffer, 'all'> = defaultBuffer;
  let nextId = options.startId ?? 1;

  const entries: LogEntry[] = [];
  const props: Record<string, string> = {};

  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    // Skip adb buffer delimiter lines (`--------- beginning of main`)
    const beginMatch = trimmed.match(/^-{3,}\s*beginning of\s+(\w+)/i);
    if (beginMatch) {
      const bufName = beginMatch[1].toLowerCase();
      if (bufName === 'main' || bufName === 'system' || bufName === 'crash' || bufName === 'events' || bufName === 'radio') {
        currentBuffer = bufName;
      }
      continue;
    }

    // Bugreport section headers
    const secMatch = trimmed.match(SECTION_HEADER_RE);
    if (secMatch) {
      const detected = detectBufferFromHeader(secMatch[1]);
      if (detected) {
        currentBuffer = detected;
      }
      continue;
    }

    // Android getprop line `[ro.product.model]: [Pixel 9 Pro]`
    const propMatch = trimmed.match(PROPERTY_LINE_RE);
    if (propMatch) {
      props[propMatch[1]] = propMatch[2];
      continue;
    }

    // Try threadtime
    const tt = rawLine.match(THREADTIME_RE);
    if (tt) {
      const tag = tt[6].trim();
      const buffer = inferBuffer && currentBuffer === 'main' ? inferBufferFromTag(tag, currentBuffer) : currentBuffer;
      entries.push({
        id: nextId++,
        timestamp: (tt[1] ?? '') + tt[2],
        pid: tt[3],
        tid: tt[4],
        level: normalizeLevel(tt[5]),
        tag,
        message: tt[7],
        buffer,
        raw: rawLine,
      });
      continue;
    }

    // Try time format
    const tm = rawLine.match(TIME_RE);
    if (tm) {
      const tag = tm[4].trim();
      const buffer = inferBuffer && currentBuffer === 'main' ? inferBufferFromTag(tag, currentBuffer) : currentBuffer;
      entries.push({
        id: nextId++,
        timestamp: (tm[1] ?? '') + tm[2],
        pid: tm[5],
        tid: '—',
        level: normalizeLevel(tm[3]),
        tag,
        message: tm[6],
        buffer,
        raw: rawLine,
      });
      continue;
    }

    // Try brief format
    const br = rawLine.match(BRIEF_RE);
    if (br) {
      const tag = br[2].trim();
      const buffer = inferBuffer && currentBuffer === 'main' ? inferBufferFromTag(tag, currentBuffer) : currentBuffer;
      entries.push({
        id: nextId++,
        timestamp: '—',
        pid: br[3],
        tid: '—',
        level: normalizeLevel(br[1]),
        tag,
        message: br[4],
        buffer,
        raw: rawLine,
      });
      continue;
    }

    // Try tag format
    const tg = rawLine.match(TAG_RE);
    if (tg) {
      const tag = tg[2].trim();
      const buffer = inferBuffer && currentBuffer === 'main' ? inferBufferFromTag(tag, currentBuffer) : currentBuffer;
      entries.push({
        id: nextId++,
        timestamp: '—',
        pid: '—',
        tid: '—',
        level: normalizeLevel(tg[1]),
        tag,
        message: tg[3],
        buffer,
        raw: rawLine,
      });
      continue;
    }

    // Try process format
    const pr = rawLine.match(PROCESS_RE);
    if (pr) {
      const body = pr[3];
      const trailingTag = body.match(/^(.*?)\s+\(([^)]+)\)\s*$/);
      const tag = trailingTag ? trailingTag[2].trim() : 'Process';
      const message = trailingTag ? trailingTag[1] : body;
      entries.push({
        id: nextId++,
        timestamp: '—',
        pid: pr[2],
        tid: '—',
        level: normalizeLevel(pr[1]),
        tag,
        message,
        buffer: currentBuffer,
        raw: rawLine,
      });
      continue;
    }

    // Continuation line (e.g., stack trace `    at com.example...`, `Caused by: ...`)
    const looksLikeContinuation =
      /^\s+(at\s+|Caused by:|Suppressed:|\.\.\.\s+\d+\s+more)/.test(rawLine) ||
      /^(\t| {2,})/.test(rawLine);

    if (looksLikeContinuation && entries.length > 0) {
      const prev = entries[entries.length - 1];
      prev.message = `${prev.message}\n${rawLine.trimEnd()}`;
      prev.raw = `${prev.raw}\n${rawLine}`;
      continue;
    }

    // Unparsed standalone line fallback
    entries.push({
      id: nextId++,
      timestamp: '—',
      pid: '—',
      tid: '—',
      level: 'I',
      tag: 'Log',
      message: rawLine,
      buffer: currentBuffer,
      raw: rawLine,
    });
  }

  return { entries, props, nextId };
}

export function buildDeviceInfoFromProps(
  props: Record<string, string>,
  serial = 'Unknown',
  extras: Partial<DeviceInfo> = {}
): DeviceInfo {
  return {
    serial: extras.serial ?? props['ro.serialno'] ?? props['ro.boot.serialno'] ?? serial,
    model: props['ro.product.model'] || props['ro.product.vendor.model'] || 'Android Device',
    manufacturer: props['ro.product.manufacturer'] || props['ro.product.vendor.manufacturer'] || 'Unknown',
    brand: props['ro.product.brand'] || undefined,
    device: props['ro.product.device'] || undefined,
    androidVersion: props['ro.build.version.release'] || 'Unknown',
    sdkVersion: props['ro.build.version.sdk'] || '—',
    buildId: props['ro.build.display.id'] || props['ro.build.id'] || '—',
    securityPatch: props['ro.build.version.security_patch'] || undefined,
    abi: props['ro.product.cpu.abi'] || undefined,
    rawProps: props,
    ...extras,
  };
}

export function compileSearchMatcher(query: string, useRegex: boolean): { test: (value: string) => boolean; error: string | null } {
  const trimmed = query.trim();
  if (!trimmed) {
    return { test: () => true, error: null };
  }
  if (useRegex) {
    try {
      const re = new RegExp(trimmed, 'i');
      return { test: (v) => re.test(v), error: null };
    } catch (err) {
      return {
        test: () => false,
        error: err instanceof Error ? err.message : 'Invalid regular expression',
      };
    }
  }
  const needle = trimmed.toLowerCase();
  return {
    test: (v) => v.toLowerCase().includes(needle),
    error: null,
  };
}

export function filterLogs(
  entries: LogEntry[],
  filter: LogFilter,
  bookmarkedIds: Set<number> = new Set()
): { filtered: LogEntry[]; regexError: string | null } {
  const matcher = compileSearchMatcher(filter.search, filter.useRegex);
  if (matcher.error) {
    return { filtered: [], regexError: matcher.error };
  }

  const levelSet = new Set<LogLevel>(filter.levels);
  const tagNeedle = filter.tag.trim();
  const pidNeedle = filter.pid.trim();

  const filtered = entries.filter((entry) => {
    if (!levelSet.has(entry.level)) return false;
    if (filter.buffer !== 'all' && entry.buffer !== filter.buffer) return false;
    if (tagNeedle && entry.tag !== tagNeedle) return false;
    if (pidNeedle && entry.pid !== pidNeedle) return false;
    if (filter.bookmarkedOnly && !bookmarkedIds.has(entry.id)) return false;
    if (filter.search.trim()) {
      const haystack = `${entry.tag} ${entry.message} ${entry.pid} ${entry.tid} ${entry.timestamp}`;
      if (!matcher.test(haystack)) return false;
    }
    return true;
  });

  return { filtered, regexError: null };
}

export function computeLogStats(entries: LogEntry[]): LogStats {
  const byLevel: Record<LogLevel, number> = { V: 0, D: 0, I: 0, W: 0, E: 0, F: 0 };
  const byBuffer: Record<Exclude<LogBuffer, 'all'>, number> = {
    main: 0,
    system: 0,
    crash: 0,
    events: 0,
    radio: 0,
  };
  const tags = new Set<string>();

  for (const entry of entries) {
    byLevel[entry.level]++;
    byBuffer[entry.buffer]++;
    tags.add(entry.tag);
  }

  return {
    total: entries.length,
    byLevel,
    byBuffer,
    uniqueTags: tags.size,
  };
}

export function getTopTags(entries: LogEntry[], limit = 40): TagCount[] {
  const map = new Map<string, { count: number; errors: number }>();
  for (const entry of entries) {
    const prev = map.get(entry.tag);
    const isErr = entry.level === 'E' || entry.level === 'F';
    if (prev) {
      prev.count++;
      if (isErr) prev.errors++;
    } else {
      map.set(entry.tag, { count: 1, errors: isErr ? 1 : 0 });
    }
  }
  return Array.from(map.entries())
    .map(([tag, val]) => ({ tag, count: val.count, errors: val.errors }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit);
}
