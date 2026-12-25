export type LogLevel = 'V' | 'D' | 'I' | 'W' | 'E' | 'F';

export type LogBuffer = 'all' | 'main' | 'system' | 'crash' | 'events' | 'radio';

export type ExportFormat = 'log' | 'txt' | 'json' | 'csv' | 'report';

export type WorkspaceView = 'guide' | 'logs' | 'device' | 'commands' | 'snapshots' | 'pixelos' | 'lunaris' | 'desktop';

export type ConnectionStatus =
  | 'disconnected'
  | 'requesting'
  | 'connecting'
  | 'authorizing'
  | 'connected'
  | 'error';

export type CaptureSource = 'usb' | 'file' | 'sample';

export interface LogEntry {
  id: number;
  timestamp: string;
  pid: string;
  tid: string;
  level: LogLevel;
  tag: string;
  message: string;
  buffer: Exclude<LogBuffer, 'all'>;
  raw: string;
}

export interface DeviceInfo {
  serial: string;
  model: string;
  manufacturer: string;
  brand?: string;
  device?: string;
  androidVersion: string;
  sdkVersion: string;
  buildId: string;
  securityPatch?: string;
  abi?: string;
  batteryLevel?: string;
  batteryStatus?: string;
  memoryTotal?: string;
  memoryAvailable?: string;
  uptime?: string;
  storageInfo?: string;
  isSample?: boolean;
  rawProps?: Record<string, string>;
}

export interface LogFilter {
  search: string;
  useRegex: boolean;
  levels: LogLevel[];
  buffer: LogBuffer;
  tag: string;
  pid: string;
  bookmarkedOnly: boolean;
}

export interface LogStats {
  total: number;
  byLevel: Record<LogLevel, number>;
  byBuffer: Record<Exclude<LogBuffer, 'all'>, number>;
  uniqueTags: number;
}

export interface TagCount {
  tag: string;
  count: number;
  errors: number;
}

export interface CaptureMetadata {
  name: string;
  source: CaptureSource;
  capturedAt: string;
  deviceLabel: string;
  entryCount: number;
  isSample?: boolean;
}

export interface SavedSnapshot extends CaptureMetadata {
  id: string;
  errorCount: number;
  fatalCount: number;
  warningCount: number;
  rawLog: string;
  device?: DeviceInfo;
}

export interface WebUsbEnvironment {
  supported: boolean;
  secureContext: boolean;
  inIframe: boolean;
  browserHint: string;
  reason?: string;
}
