import type { DeviceInfo, ExportFormat, LogBuffer, LogEntry, LogLevel } from '../types/logs';
import { computeLogStats, getTopTags, LOG_LEVEL_LABELS } from './logcatParser';

export interface ExportMeta {
  captureName: string;
  device?: DeviceInfo | null;
  exportedAt?: string;
  scopeLabel?: string;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function formatAsRawLog(entries: LogEntry[]): string {
  return entries
    .map((entry) => {
      if (entry.raw && entry.raw.trim().length > 0) {
        return entry.raw;
      }
      return `${entry.timestamp}  ${entry.pid.padStart(5)} ${entry.tid.padStart(5)} ${entry.level} ${entry.tag}: ${entry.message}`;
    })
    .join('\n');
}

export function formatAsText(entries: LogEntry[], meta: ExportMeta): string {
  const exportedAt = meta.exportedAt ?? new Date().toISOString();
  const lines: string[] = [
    `Android System Log Export — ${meta.captureName}`,
    `Exported: ${exportedAt}`,
    `Entries: ${entries.length}`,
  ];
  if (meta.scopeLabel) lines.push(`Scope: ${meta.scopeLabel}`);
  if (meta.device) {
    lines.push(
      `Device: ${meta.device.manufacturer} ${meta.device.model} (Android ${meta.device.androidVersion}, API ${meta.device.sdkVersion})`
    );
    lines.push(`Serial: ${meta.device.serial} | Build: ${meta.device.buildId}`);
    if (meta.device.isSample) {
      lines.push('Source: Sample demonstration capture (not from a connected physical device)');
    }
  }
  lines.push('------------------------------------------------------------------------');
  lines.push('');
  lines.push(formatAsRawLog(entries));
  return lines.join('\n');
}

export function formatAsJson(entries: LogEntry[], meta: ExportMeta): string {
  const payload = {
    capture: meta.captureName,
    exportedAt: meta.exportedAt ?? new Date().toISOString(),
    scope: meta.scopeLabel ?? 'all',
    entryCount: entries.length,
    device: meta.device
      ? {
          serial: meta.device.serial,
          manufacturer: meta.device.manufacturer,
          model: meta.device.model,
          androidVersion: meta.device.androidVersion,
          sdkVersion: meta.device.sdkVersion,
          buildId: meta.device.buildId,
          securityPatch: meta.device.securityPatch,
          isSample: Boolean(meta.device.isSample),
        }
      : null,
    logs: entries.map((e) => ({
      id: e.id,
      timestamp: e.timestamp,
      buffer: e.buffer,
      level: e.level,
      levelName: LOG_LEVEL_LABELS[e.level],
      pid: e.pid,
      tid: e.tid,
      tag: e.tag,
      message: e.message,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function formatAsCsv(entries: LogEntry[]): string {
  const header = ['id', 'timestamp', 'buffer', 'level', 'pid', 'tid', 'tag', 'message'].join(',');
  const rows = entries.map((e) =>
    [
      String(e.id),
      csvEscape(e.timestamp),
      csvEscape(e.buffer),
      csvEscape(e.level),
      csvEscape(e.pid),
      csvEscape(e.tid),
      csvEscape(e.tag),
      csvEscape(e.message),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function formatDiagnosticReport(entries: LogEntry[], meta: ExportMeta): string {
  const exportedAt = meta.exportedAt ?? new Date().toISOString();
  const stats = computeLogStats(entries);
  const topTags = getTopTags(entries, 10);
  const critical = entries.filter((e) => e.level === 'F' || e.level === 'E');

  const lines: string[] = [
    'ANDROID DIAGNOSTIC LOG REPORT',
    '========================================================================',
    `Capture:   ${meta.captureName}`,
    `Exported:  ${exportedAt}`,
    `Scope:     ${meta.scopeLabel ?? 'All captured entries'}`,
  ];

  if (meta.device) {
    lines.push(`Device:    ${meta.device.manufacturer} ${meta.device.model}`);
    lines.push(`OS:        Android ${meta.device.androidVersion} (API ${meta.device.sdkVersion})`);
    lines.push(`Build:     ${meta.device.buildId}`);
    lines.push(`Serial:    ${meta.device.serial}`);
    if (meta.device.batteryLevel) lines.push(`Battery:   ${meta.device.batteryLevel}`);
    if (meta.device.isSample) lines.push('Note:      Generated from sample capture data.');
  }

  lines.push('');
  lines.push('SEVERITY BREAKDOWN');
  lines.push('------------------------------------------------------------------------');
  lines.push(`Total entries: ${stats.total}`);
  lines.push(`Fatal (F):     ${stats.byLevel.F}`);
  lines.push(`Error (E):     ${stats.byLevel.E}`);
  lines.push(`Warning (W):   ${stats.byLevel.W}`);
  lines.push(`Info (I):      ${stats.byLevel.I}`);
  lines.push(`Debug (D):     ${stats.byLevel.D}`);
  lines.push(`Verbose (V):   ${stats.byLevel.V}`);

  lines.push('');
  lines.push('BUFFER BREAKDOWN');
  lines.push('------------------------------------------------------------------------');
  lines.push(`main:   ${stats.byBuffer.main}`);
  lines.push(`system: ${stats.byBuffer.system}`);
  lines.push(`crash:  ${stats.byBuffer.crash}`);
  lines.push(`events: ${stats.byBuffer.events}`);
  lines.push(`radio:  ${stats.byBuffer.radio}`);

  lines.push('');
  lines.push('TOP TAGS');
  lines.push('------------------------------------------------------------------------');
  for (const t of topTags) {
    lines.push(`${t.tag.padEnd(28)} ${String(t.count).padStart(5)} lines  (${t.errors} err/fatal)`);
  }

  lines.push('');
  lines.push(`ERRORS & FATAL EVENTS (${critical.length})`);
  lines.push('------------------------------------------------------------------------');
  if (critical.length === 0) {
    lines.push('No error or fatal entries found in this selection.');
  } else {
    for (const entry of critical) {
      lines.push(`[${entry.buffer}] ${entry.timestamp}  ${entry.pid}/${entry.tid}  ${entry.level}/${entry.tag}: ${entry.message}`);
    }
  }

  return lines.join('\n');
}

export function generateExportContent(
  entries: LogEntry[],
  format: ExportFormat,
  meta: ExportMeta
): { content: string; mimeType: string; extension: string } {
  switch (format) {
    case 'log':
      return {
        content: formatAsRawLog(entries),
        mimeType: 'text/plain;charset=utf-8',
        extension: 'log',
      };
    case 'txt':
      return {
        content: formatAsText(entries, meta),
        mimeType: 'text/plain;charset=utf-8',
        extension: 'txt',
      };
    case 'json':
      return {
        content: formatAsJson(entries, meta),
        mimeType: 'application/json;charset=utf-8',
        extension: 'json',
      };
    case 'csv':
      return {
        content: formatAsCsv(entries),
        mimeType: 'text/csv;charset=utf-8',
        extension: 'csv',
      };
    case 'report':
      return {
        content: formatDiagnosticReport(entries, meta),
        mimeType: 'text/plain;charset=utf-8',
        extension: 'txt',
      };
  }
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'android-system-logs';
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface AdbCommandOptions {
  shell: 'unix' | 'powershell';
  buffers: Exclude<LogBuffer, 'all'>[];
  minLevel: LogLevel;
  tag: string;
  tailLines: number;
  filename: string;
}

export function buildAdbCommand(opts: AdbCommandOptions): string {
  const activeBuffers = opts.buffers.length > 0 ? opts.buffers : ['main', 'system', 'crash'];
  const bufFlags = activeBuffers.map((b) => `-b ${b}`).join(' ');
  const tailFlag = opts.tailLines > 0 ? `-t ${opts.tailLines}` : '';
  const tagTrimmed = opts.tag.trim();
  const filterSpec = tagTrimmed ? `${tagTrimmed}:${opts.minLevel} *:S` : `*:${opts.minLevel}`;
  const outName = opts.filename.trim() || 'android-logcat.log';

  const parts = ['adb logcat -d -v threadtime', bufFlags, tailFlag, filterSpec].filter(Boolean);
  if (opts.shell === 'powershell') {
    return `${parts.join(' ')} | Out-File -Encoding utf8 ${outName}`;
  }
  return `${parts.join(' ')} > "${outName}"`;
}
