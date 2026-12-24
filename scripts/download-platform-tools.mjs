import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const targetDir = path.resolve(process.cwd(), 'build-resources', 'platform-tools');
const zipPath = path.resolve(process.cwd(), 'build-resources', 'platform-tools-latest-windows.zip');
const url = 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip';

async function main() {
  fs.mkdirSync(path.dirname(zipPath), { recursive: true });
  console.log(`Downloading ${url}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download platform-tools: HTTP ${res.status}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(zipPath, Buffer.from(arrayBuffer));

  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }

  console.log('Extracting platform-tools...');
  if (process.platform === 'win32') {
    execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path '${zipPath}' -DestinationPath '${path.dirname(targetDir)}' -Force`,
    ], { stdio: 'inherit' });
  } else {
    execFileSync('unzip', ['-q', '-o', zipPath, '-d', path.dirname(targetDir)], { stdio: 'inherit' });
  }

  fs.rmSync(zipPath, { force: true });
  console.log(`Bundled Android platform-tools ready at: ${targetDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
