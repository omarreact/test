import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run(process.execPath, [path.join('scripts', 'download-platform-tools.mjs')]);

const toolsDir = path.join(root, 'build-resources', 'platform-tools');
if (!fs.existsSync(path.join(toolsDir, 'adb.exe')) || !fs.existsSync(path.join(toolsDir, 'fastboot.exe'))) {
  console.error('platform-tools download did not produce adb.exe and fastboot.exe.');
  process.exit(1);
}

run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { ELECTRON_BUILD: 'true' });
run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:electron']);
run(process.platform === 'win32' ? 'npx.cmd' : 'npx', [
  'electron-builder',
  '--win',
  '--x64',
  '--config',
  'electron-builder.yml',
]);

const releaseDir = path.join(root, 'release');
const installers = fs.existsSync(releaseDir)
  ? fs.readdirSync(releaseDir).filter((name) => name.toLowerCase().endsWith('.exe'))
  : [];
if (installers.length === 0) {
  console.error('Build finished without producing any .exe files in release/.');
  process.exit(1);
}

console.log('Windows installers:');
for (const name of installers) {
  console.log(`  ${path.join(releaseDir, name)}`);
}
