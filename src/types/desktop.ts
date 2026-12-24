export type RebootTarget = 'system' | 'bootloader' | 'fastboot' | 'recovery' | 'sideload';
export type SafeFlashPartition = 'vbmeta' | 'vbmeta_system' | 'vbmeta_vendor' | 'system' | 'boot' | 'dtbo' | 'recovery';

export interface DesktopDeviceRecord {
  serial: string;
  state: 'device' | 'unauthorized' | 'offline' | 'recovery' | 'sideload' | 'bootloader' | 'fastboot' | 'unknown';
  transport: 'adb' | 'fastboot';
  model?: string;
  product?: string;
  device?: string;
}

export interface DesktopToolsStatus {
  platform: string;
  adbAvailable: boolean;
  adbVersion?: string;
  adbPath?: string;
  fastbootAvailable: boolean;
  fastbootVersion?: string;
  fastbootPath?: string;
  pythonAvailable: boolean;
  mtkclientPath?: string;
  platformToolsDir?: string;
}

export interface DesktopCommandResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  exitCode: number;
  error?: string;
}

export interface DesktopFlashRequest {
  serial: string;
  partition: SafeFlashPartition;
  imagePath: string;
  disableVerity?: boolean;
  disableVerification?: boolean;
}

export interface LogBridgeDesktopApi {
  isDesktop: true;
  getToolsStatus: () => Promise<DesktopToolsStatus>;
  listDevices: () => Promise<DesktopDeviceRecord[]>;
  runAdbShell: (serial: string, command: string) => Promise<DesktopCommandResult>;
  dumpLogcat: (serial: string, buffer: string, maxLines: number) => Promise<DesktopCommandResult>;
  clearLogcat: (serial: string, buffer: string) => Promise<DesktopCommandResult>;
  rebootDevice: (serial: string, target: RebootTarget) => Promise<DesktopCommandResult>;
  pickFile: (title: string, filters: { name: string; extensions: string[] }[]) => Promise<string | null>;
  sideloadZip: (serial: string, zipPath: string) => Promise<DesktopCommandResult>;
  flashPartition: (request: DesktopFlashRequest) => Promise<DesktopCommandResult>;
  wipeUserData: (serial: string) => Promise<DesktopCommandResult>;
  killAdbServer: () => Promise<DesktopCommandResult>;
  openExternalUrl: (url: string) => Promise<boolean>;
  saveTextFile: (suggestedName: string, content: string) => Promise<string | null>;
  onProgress: (cb: (line: string) => void) => () => void;
}
