import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFastbootFlashArgs,
  buildLogcatArgs,
  isAllowedShellCommand,
  isSafeExternalUrl,
  isSafeFlashPartition,
  isValidRebootTarget,
  parseAdbDevicesOutput,
  parseFastbootDevicesOutput,
} from './validators';

test('parseAdbDevicesOutput extracts connected, unauthorized, and metadata fields', () => {
  const output = `List of devices attached
4A12E908\tdevice usb:1-2 product:innova10 model:Innova_10 device:innova10 transport_id:4
99887766\tunauthorized transport_id:5
`;
  const devices = parseAdbDevicesOutput(output);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].serial, '4A12E908');
  assert.equal(devices[0].state, 'device');
  assert.equal(devices[0].model, 'Innova 10');
  assert.equal(devices[0].device, 'innova10');
  assert.equal(devices[1].state, 'unauthorized');
});

test('parseFastbootDevicesOutput parses bootloader and fastbootd states', () => {
  const output = `4A12E908\tfastboot\nABCD1234\tfastbootd\n`;
  const devices = parseFastbootDevicesOutput(output);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].state, 'bootloader');
  assert.equal(devices[1].state, 'fastboot');
});

test('security validators allow safe commands and block dangerous partitions or shell injection', () => {
  assert.equal(isAllowedShellCommand('getprop'), true);
  assert.equal(isAllowedShellCommand('rm -rf /'), false);
  assert.equal(isValidRebootTarget('fastboot'), true);
  assert.equal(isValidRebootTarget('format'), false);
  assert.equal(isSafeFlashPartition('vbmeta'), true);
  assert.equal(isSafeFlashPartition('preloader'), false);
  assert.equal(isSafeExternalUrl('https://pixelos.net/'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);

  const logArgs = buildLogcatArgs('4A12E908', 'crash', 1000);
  assert.deepEqual(logArgs, ['-s', '4A12E908', 'logcat', '-d', '-v', 'threadtime', '-b', 'crash', '-t', '1000']);
  assert.throws(() => buildLogcatArgs('bad;serial', 'main', 100));

  const flashArgs = buildFastbootFlashArgs({
    serial: '4A12E908',
    partition: 'vbmeta',
    imagePath: 'C:\\backup\\vbmeta.img',
    disableVerity: true,
    disableVerification: true,
  });
  assert.deepEqual(flashArgs, [
    '-s',
    '4A12E908',
    '--disable-verity',
    '--disable-verification',
    'flash',
    'vbmeta',
    'C:\\backup\\vbmeta.img',
  ]);
  assert.throws(() =>
    buildFastbootFlashArgs({
      serial: '4A12E908',
      partition: 'preloader',
      imagePath: 'C:\\backup\\preloader.bin',
    })
  );
});
