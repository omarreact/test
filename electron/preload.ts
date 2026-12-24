import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopFlashRequest, LogBridgeDesktopApi, RebootTarget } from '../src/types/desktop';

const api: LogBridgeDesktopApi = {
  isDesktop: true,
  getToolsStatus: () => ipcRenderer.invoke('tools:status'),
  listDevices: () => ipcRenderer.invoke('adb:listDevices'),
  runAdbShell: (serial: string, command: string) => ipcRenderer.invoke('adb:shell', serial, command),
  dumpLogcat: (serial: string, buffer: string, maxLines: number) =>
    ipcRenderer.invoke('adb:dumpLogcat', serial, buffer, maxLines),
  clearLogcat: (serial: string, buffer: string) => ipcRenderer.invoke('adb:clearLogcat', serial, buffer),
  rebootDevice: (serial: string, target: RebootTarget) => ipcRenderer.invoke('adb:reboot', serial, target),
  pickFile: (title: string, filters: { name: string; extensions: string[] }[]) =>
    ipcRenderer.invoke('dialog:pickFile', title, filters),
  sideloadZip: (serial: string, zipPath: string) => ipcRenderer.invoke('adb:sideload', serial, zipPath),
  flashPartition: (request: DesktopFlashRequest) => ipcRenderer.invoke('fastboot:flash', request),
  wipeUserData: (serial: string) => ipcRenderer.invoke('fastboot:wipeData', serial),
  killAdbServer: () => ipcRenderer.invoke('adb:killServer'),
  openExternalUrl: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  saveTextFile: (suggestedName: string, content: string) =>
    ipcRenderer.invoke('dialog:saveTextFile', suggestedName, content),
  onProgress: (cb: (line: string) => void) => {
    const listener = (_event: unknown, line: string) => cb(line);
    ipcRenderer.on('logbridge:progress', listener);
    return () => ipcRenderer.removeListener('logbridge:progress', listener);
  },
};

contextBridge.exposeInMainWorld('logbridgeDesktop', api);
