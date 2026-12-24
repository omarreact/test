import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type {
  DesktopCommandResult,
  DesktopDeviceRecord,
  DesktopFlashRequest,
  DesktopToolsStatus,
} from '../src/types/desktop';
import {
  buildFastbootFlashArgs,
  buildLogcatArgs,
  isAllowedShellCommand,
  isSafeExternalUrl,
  isValidBuffer,
  isValidImagePath,
  isValidRebootTarget,
  isValidSerial,
  parseAdbDevicesOutput,
  parseFastbootDevicesOutput,
} from './validators';

const isWin = process.platform === 'win32';
const exeSuffix = isWin ? '.exe' : '';

let mainWindow: BrowserWindow | null = null;

function resolveBundledTool(name: string): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'platform-tools', `${name}${exeSuffix}`),
    path.join(__dirname, '..', '..', 'build-resources', 'platform-tools', `${name}${exeSuffix}`),
    path.join(process.cwd(), 'build-resources', 'platform-tools', `${name}${exeSuffix}`),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return `${name}${exeSuffix}`;
}

function runExecFile(bin: string, args: string[], timeoutMs = 45_000): Promise<DesktopCommandResult> {
  return new Promise((resolve) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, maxBuffer: 25 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          resolve({
            ok: false,
            stdout: stdout?.toString() ?? '',
            stderr: stderr?.toString() ?? '',
            exitCode: typeof (error as { code?: number }).code === 'number' ? (error as { code: number }).code : 1,
            error: error.message,
          });
          return;
        }
        resolve({
          ok: true,
          stdout: stdout?.toString() ?? '',
          stderr: stderr?.toString() ?? '',
          exitCode: 0,
        });
      }
    );
  });
}

function runStreamingTool(bin: string, args: string[]): Promise<DesktopCommandResult> {
  return new Promise((resolve) => {
    const child = spawn(bin, args, { windowsHide: true });
    let stdout = '';
    let stderr = '';

    const emitLine = (chunk: Buffer) => {
      const text = chunk.toString();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('logbridge:progress', text);
      }
      return text;
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += emitLine(chunk);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += emitLine(chunk);
    });
    child.on('error', (err) => {
      resolve({ ok: false, stdout, stderr, exitCode: 1, error: err.message });
    });
    child.on('close', (code) => {
      resolve({ ok: code === 0, stdout, stderr, exitCode: code ?? 1 });
    });
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'LogBridge — Android & PixelOS Desktop Studio',
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('tools:status', async (): Promise<DesktopToolsStatus> => {
    const adbPath = resolveBundledTool('adb');
    const fastbootPath = resolveBundledTool('fastboot');
    const [adbRes, fbRes, pyRes] = await Promise.all([
      runExecFile(adbPath, ['version'], 10_000),
      runExecFile(fastbootPath, ['--version'], 10_000),
      runExecFile(isWin ? 'py' : 'python3', ['--version'], 8_000),
    ]);

    const bundledDir = path.join(process.resourcesPath ?? '', 'platform-tools');
    return {
      platform: process.platform,
      adbAvailable: adbRes.ok,
      adbVersion: adbRes.ok ? adbRes.stdout.split(/\r?\n/)[0]?.trim() : undefined,
      adbPath: adbRes.ok ? adbPath : undefined,
      fastbootAvailable: fbRes.ok,
      fastbootVersion: fbRes.ok ? fbRes.stdout.split(/\r?\n/)[0]?.trim() : undefined,
      fastbootPath: fbRes.ok ? fastbootPath : undefined,
      pythonAvailable: pyRes.ok,
      platformToolsDir: fs.existsSync(bundledDir) ? bundledDir : undefined,
    };
  });

  ipcMain.handle('adb:listDevices', async (): Promise<DesktopDeviceRecord[]> => {
    const adbPath = resolveBundledTool('adb');
    const fbPath = resolveBundledTool('fastboot');
    const [adbRes, fbRes] = await Promise.all([
      runExecFile(adbPath, ['devices', '-l'], 12_000),
      runExecFile(fbPath, ['devices'], 12_000),
    ]);
    const list: DesktopDeviceRecord[] = [];
    if (adbRes.ok) list.push(...parseAdbDevicesOutput(adbRes.stdout));
    if (fbRes.ok) list.push(...parseFastbootDevicesOutput(fbRes.stdout));
    return list;
  });

  ipcMain.handle('adb:shell', async (_e, serial: string, command: string): Promise<DesktopCommandResult> => {
    if (!isValidSerial(serial)) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Invalid device serial.' };
    }
    if (!isAllowedShellCommand(command)) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Command is not in the allowed read-only list.' };
    }
    const adbPath = resolveBundledTool('adb');
    return runExecFile(adbPath, ['-s', serial, 'shell', command.trim()], 25_000);
  });

  ipcMain.handle('adb:dumpLogcat', async (_e, serial: string, buffer: string, maxLines: number): Promise<DesktopCommandResult> => {
    try {
      const args = buildLogcatArgs(serial, buffer, maxLines);
      const adbPath = resolveBundledTool('adb');
      return await runExecFile(adbPath, args, 45_000);
    } catch (err) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: err instanceof Error ? err.message : 'Invalid logcat request.' };
    }
  });

  ipcMain.handle('adb:clearLogcat', async (_e, serial: string, buffer: string): Promise<DesktopCommandResult> => {
    if (!isValidSerial(serial) || !isValidBuffer(buffer)) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Invalid serial or buffer.' };
    }
    const adbPath = resolveBundledTool('adb');
    return runExecFile(adbPath, ['-s', serial, 'logcat', '-b', buffer, '-c'], 15_000);
  });

  ipcMain.handle('adb:reboot', async (_e, serial: string, target: string): Promise<DesktopCommandResult> => {
    if (!isValidSerial(serial) || !isValidRebootTarget(target)) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Invalid serial or reboot target.' };
    }
    const adbPath = resolveBundledTool('adb');
    const args = target === 'system' ? ['-s', serial, 'reboot'] : ['-s', serial, 'reboot', target];
    return runExecFile(adbPath, args, 15_000);
  });

  ipcMain.handle('adb:killServer', async (): Promise<DesktopCommandResult> => {
    const adbPath = resolveBundledTool('adb');
    return runExecFile(adbPath, ['kill-server'], 10_000);
  });

  ipcMain.handle('dialog:pickFile', async (_e, title: string, filters: { name: string; extensions: string[] }[]) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: String(title || 'Select file'),
      properties: ['openFile'],
      filters: Array.isArray(filters) ? filters : [],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('dialog:saveTextFile', async (_e, suggestedName: string, content: string) => {
    if (!mainWindow) return null;
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.basename(String(suggestedName || 'export.txt')),
    });
    if (result.canceled || !result.filePath) return null;
    fs.writeFileSync(result.filePath, String(content ?? ''), 'utf8');
    return result.filePath;
  });

  ipcMain.handle('adb:sideload', async (_e, serial: string, zipPath: string): Promise<DesktopCommandResult> => {
    if (!isValidSerial(serial) || !isValidImagePath(zipPath) || !zipPath.toLowerCase().endsWith('.zip')) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Provide a valid device serial and .zip ROM package.' };
    }
    const adbPath = resolveBundledTool('adb');
    return runStreamingTool(adbPath, ['-s', serial, 'sideload', zipPath]);
  });

  ipcMain.handle('fastboot:flash', async (_e, request: DesktopFlashRequest): Promise<DesktopCommandResult> => {
    try {
      const args = buildFastbootFlashArgs(request);
      const fbPath = resolveBundledTool('fastboot');
      return await runStreamingTool(fbPath, args);
    } catch (err) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: err instanceof Error ? err.message : 'Invalid flash request.' };
    }
  });

  ipcMain.handle('fastboot:wipeData', async (_e, serial: string): Promise<DesktopCommandResult> => {
    if (!isValidSerial(serial)) {
      return { ok: false, stdout: '', stderr: '', exitCode: 1, error: 'Invalid device serial.' };
    }
    const fbPath = resolveBundledTool('fastboot');
    return runStreamingTool(fbPath, ['-s', serial, '-w']);
  });

  ipcMain.handle('shell:openExternal', async (_e, url: string): Promise<boolean> => {
    if (!isSafeExternalUrl(url)) return false;
    await shell.openExternal(url);
    return true;
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
