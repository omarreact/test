import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessDeviceForPixelOs,
  generateAiPortingPrompt,
  parseAiBlueprint,
} from './deviceAdvisor';
import type { DeviceInfo } from '../types/logs';

const PIXEL_8_PRO: DeviceInfo = {
  serial: 'PIX8P',
  model: 'Pixel 8 Pro',
  manufacturer: 'Google',
  device: 'husky',
  androidVersion: '15',
  sdkVersion: '35',
  buildId: 'AP3A',
  rawProps: {
    'ro.product.device': 'husky',
    'ro.board.platform': 'zuma',
    'ro.treble.enabled': 'true',
  },
};

const INNOVA_10: DeviceInfo = {
  serial: 'INN10',
  model: 'Innova 10',
  manufacturer: 'Symphony',
  device: 'innova10',
  androidVersion: '12',
  sdkVersion: '31',
  buildId: 'SP1A',
  rawProps: {
    'ro.product.device': 'innova10',
    'ro.board.platform': 'mt6765',
    'ro.treble.enabled': 'true',
    'ro.boot.dynamic_partitions': 'true',
  },
};

test('assessDeviceForPixelOs recognizes officially supported PixelOS codename', () => {
  const result = assessDeviceForPixelOs(PIXEL_8_PRO);
  assert.equal(result.supportTier, 'official');
  assert.equal(result.needsAiPrompt, false);
  assert.equal(result.chipVendor, 'tensor');
  assert.ok(result.officialUrl?.includes('/husky'));
});

test('assessDeviceForPixelOs recommends GSI + AI prompt for Symphony Innova 10 MT6765', () => {
  const result = assessDeviceForPixelOs(INNOVA_10);
  assert.equal(result.supportTier, 'gsi-recommended');
  assert.equal(result.needsAiPrompt, true);
  assert.equal(result.chipVendor, 'mediatek');
  assert.ok(result.backupTool.includes('mtkclient'));

  const prompt = generateAiPortingPrompt(INNOVA_10, result);
  assert.ok(prompt.includes('Symphony Innova 10'));
  assert.ok(prompt.includes('twrpdtgen/android_device_symphony_innova10'));
  assert.ok(prompt.includes('```json'));
});

test('parseAiBlueprint extracts fenced JSON blueprint and custom bash scripts', () => {
  const aiReply = `Here is your plan!\n\n\`\`\`json\n{\n  "codename": "innova10",\n  "branch": "sixteen",\n  "deviceRepo": "https://github.com/demo/android_device_symphony_innova10",\n  "notes": "Verify HW1 vs HW2"\n}\n\`\`\``;
  const res = parseAiBlueprint(aiReply);
  assert.equal(res.error, null);
  assert.equal(res.blueprint?.codename, 'innova10');
  assert.equal(res.blueprint?.branch, 'sixteen');
  assert.ok(res.blueprint?.deviceRepo?.includes('demo/android_device_symphony_innova10'));

  const shReply = 'Run this:\n```bash\nrepo init -u https://github.com/PixelOS-AOSP/android_manifest.git -b fifteen\n```';
  const shRes = parseAiBlueprint(shReply);
  assert.equal(shRes.error, null);
  assert.equal(shRes.blueprint?.branch, 'fifteen');
  assert.ok(shRes.blueprint?.customScript?.includes('repo init'));

  const bad = parseAiBlueprint('Just a plain sentence with no code or JSON.');
  assert.equal(bad.blueprint, null);
  assert.ok(bad.error !== null);
});
