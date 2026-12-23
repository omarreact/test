import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeviceInfoFromProps,
  computeLogStats,
  filterLogs,
  getTopTags,
  parseLogcatText,
} from './logcatParser';
import {
  buildAdbCommand,
  formatAsCsv,
  formatAsJson,
  formatAsRawLog,
  formatDiagnosticReport,
  sanitizeFilename,
} from './logExporter';
import { loadSampleEntries } from './sampleLogs';

test('parseLogcatText parses threadtime, time, brief, tag, and process formats', () => {
  const input = [
    '12-23 12:41:08.412  1482  1509 E ActivityManager: ANR detected',
    '12-23 12:41:09.001 W/ThermalService( 1482): Temp elevated',
    'D/CameraX( 9102): Opening camera 0',
    'I/CustomTag: Simple tag format message',
    'V( 3105) Zygote forked (Zygote)',
  ].join('\n');

  const { entries } = parseLogcatText(input);
  assert.equal(entries.length, 5);

  assert.equal(entries[0].level, 'E');
  assert.equal(entries[0].pid, '1482');
  assert.equal(entries[0].tid, '1509');
  assert.equal(entries[0].tag, 'ActivityManager');
  assert.equal(entries[0].buffer, 'system');

  assert.equal(entries[1].level, 'W');
  assert.equal(entries[1].tag, 'ThermalService');
  assert.equal(entries[1].message, 'Temp elevated');

  assert.equal(entries[2].level, 'D');
  assert.equal(entries[2].pid, '9102');
  assert.equal(entries[2].tag, 'CameraX');

  assert.equal(entries[3].level, 'I');
  assert.equal(entries[3].tag, 'CustomTag');

  assert.equal(entries[4].level, 'V');
  assert.equal(entries[4].tag, 'Zygote');
});

test('parseLogcatText attaches stack trace continuation lines and detects buffers', () => {
  const input = [
    '--------- beginning of crash',
    '12-23 12:38:46.284  9102  9165 F AndroidRuntime: FATAL EXCEPTION: main',
    '    java.lang.IllegalStateException: Boom',
    '    at com.example.App.onCreate(App.kt:42)',
    '    Caused by: android.os.DeadObjectException',
    '--------- beginning of radio',
    '12-23 12:38:47.001  2910  2950 D RILJ: SIGNAL_STRENGTH',
  ].join('\n');

  const { entries } = parseLogcatText(input, { inferBuffer: false });
  assert.equal(entries.length, 2);
  assert.equal(entries[0].buffer, 'crash');
  assert.equal(entries[0].level, 'F');
  assert.ok(entries[0].message.includes('IllegalStateException: Boom'));
  assert.ok(entries[0].message.includes('at com.example.App.onCreate'));
  assert.ok(entries[0].message.includes('Caused by: android.os.DeadObjectException'));
  assert.equal(entries[1].buffer, 'radio');
});

test('parseLogcatText extracts getprop properties into DeviceInfo', () => {
  const input = [
    '[ro.product.manufacturer]: [Google]',
    '[ro.product.model]: [Pixel 9 Pro]',
    '[ro.build.version.release]: [15]',
    '[ro.build.version.sdk]: [35]',
    '[ro.build.display.id]: [AP4A.250105.002]',
    '------ SYSTEM LOG (logcat -v threadtime -d) ------',
    '12-23 12:00:00.100  1000  1000 I SystemServer: Ready',
  ].join('\n');

  const { entries, props } = parseLogcatText(input, { inferBuffer: false });
  const device = buildDeviceInfoFromProps(props, 'ABC123');
  assert.equal(device.manufacturer, 'Google');
  assert.equal(device.model, 'Pixel 9 Pro');
  assert.equal(device.androidVersion, '15');
  assert.equal(device.sdkVersion, '35');
  assert.equal(device.serial, 'ABC123');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].buffer, 'system');
});

test('filterLogs supports severity, buffer, tag, regex, bookmarks, and invalid regex', () => {
  const entries = loadSampleEntries();
  assert.ok(entries.length > 30);

  const crashOnly = filterLogs(entries, {
    search: '',
    useRegex: false,
    levels: ['V', 'D', 'I', 'W', 'E', 'F'],
    buffer: 'crash',
    tag: '',
    pid: '',
    bookmarkedOnly: false,
  });
  assert.equal(crashOnly.regexError, null);
  assert.ok(crashOnly.filtered.length >= 1);
  assert.ok(crashOnly.filtered.every((e) => e.buffer === 'crash'));

  const regexSearch = filterLogs(entries, {
    search: 'HEVC|MediaCodec',
    useRegex: true,
    levels: ['E', 'F'],
    buffer: 'all',
    tag: '',
    pid: '',
    bookmarkedOnly: false,
  });
  assert.equal(regexSearch.regexError, null);
  assert.ok(regexSearch.filtered.length >= 1);

  const badRegex = filterLogs(entries, {
    search: '[unclosed',
    useRegex: true,
    levels: ['V', 'D', 'I', 'W', 'E', 'F'],
    buffer: 'all',
    tag: '',
    pid: '',
    bookmarkedOnly: false,
  });
  assert.ok(badRegex.regexError !== null);
  assert.equal(badRegex.filtered.length, 0);

  const targetId = entries[0].id;
  const bookmarked = filterLogs(
    entries,
    {
      search: '',
      useRegex: false,
      levels: ['V', 'D', 'I', 'W', 'E', 'F'],
      buffer: 'all',
      tag: '',
      pid: '',
      bookmarkedOnly: true,
    },
    new Set([targetId])
  );
  assert.equal(bookmarked.filtered.length, 1);
  assert.equal(bookmarked.filtered[0].id, targetId);
});

test('computeLogStats and getTopTags return accurate totals', () => {
  const entries = loadSampleEntries();
  const stats = computeLogStats(entries);
  const sumLevels = Object.values(stats.byLevel).reduce((a, b) => a + b, 0);
  const sumBuffers = Object.values(stats.byBuffer).reduce((a, b) => a + b, 0);
  assert.equal(sumLevels, stats.total);
  assert.equal(sumBuffers, stats.total);
  assert.ok(stats.byLevel.F >= 1);
  assert.ok(stats.byLevel.E >= 2);

  const top = getTopTags(entries, 5);
  assert.equal(top.length, 5);
  assert.ok(top[0].count >= top[1].count);
});

test('exporters produce valid raw log, JSON, escaped CSV, diagnostic report, and ADB commands', () => {
  const entries = loadSampleEntries().slice(0, 6);
  const raw = formatAsRawLog(entries);
  assert.ok(raw.includes('SystemServer'));

  const jsonText = formatAsJson(entries, { captureName: 'Unit Test' });
  const parsed = JSON.parse(jsonText);
  assert.equal(parsed.entryCount, 6);
  assert.equal(parsed.logs.length, 6);

  const csv = formatAsCsv([
    {
      id: 1,
      timestamp: '12-23 12:00:00.000',
      buffer: 'main',
      level: 'E',
      pid: '100',
      tid: '101',
      tag: 'Tag',
      message: 'Quoted "value", with comma',
      raw: 'raw',
    },
  ]);
  assert.ok(csv.includes('"Quoted ""value"", with comma"'));

  const report = formatDiagnosticReport(loadSampleEntries(), { captureName: 'Diagnostic' });
  assert.ok(report.includes('ANDROID DIAGNOSTIC LOG REPORT'));
  assert.ok(report.includes('FATAL EXCEPTION'));

  const unixCmd = buildAdbCommand({
    shell: 'unix',
    buffers: ['main', 'system', 'crash'],
    minLevel: 'W',
    tag: 'ActivityManager',
    tailLines: 2000,
    filename: 'phone.log',
  });
  assert.equal(
    unixCmd,
    'adb logcat -d -v threadtime -b main -b system -b crash -t 2000 ActivityManager:W *:S > "phone.log"'
  );

  const psCmd = buildAdbCommand({
    shell: 'powershell',
    buffers: ['system'],
    minLevel: 'E',
    tag: '',
    tailLines: 0,
    filename: 'err.log',
  });
  assert.equal(
    psCmd,
    'adb logcat -d -v threadtime -b system *:E | Out-File -Encoding utf8 err.log'
  );

  assert.equal(sanitizeFilename('Pixel 8 Pro Logs!'), 'pixel-8-pro-logs');
});
