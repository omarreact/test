import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAllInOneBundleScript,
  DEFAULT_HOST_CONFIG,
  evaluateReadiness,
  generatePixelOsFiles,
  INNOVA_10_SOURCES,
} from './pixelosEnv';

test('evaluateReadiness flags insufficient RAM/disk for full source build and passes GSI mode', () => {
  const lowSource = evaluateReadiness({
    ...DEFAULT_HOST_CONFIG,
    strategy: 'source',
    ramGb: 8,
    diskGb: 100,
    cpuCores: 4,
  });
  assert.equal(lowSource.overall, 'insufficient');
  assert.equal(lowSource.checks.find((c) => c.id === 'ram')?.status, 'fail');
  assert.equal(lowSource.checks.find((c) => c.id === 'disk')?.status, 'fail');
  assert.equal(lowSource.recommendedSwapGb, 32);

  const gsiReady = evaluateReadiness({
    ...DEFAULT_HOST_CONFIG,
    strategy: 'gsi',
    ramGb: 8,
    diskGb: 60,
    cpuCores: 4,
    os: 'ubuntu-22',
  });
  assert.equal(gsiReady.overall, 'ready');
});

test('evaluateReadiness warns on WSL2 and caps jobs by RAM', () => {
  const wsl = evaluateReadiness({
    ...DEFAULT_HOST_CONFIG,
    strategy: 'source',
    os: 'wsl2',
    ramGb: 16,
    diskGb: 320,
    cpuCores: 24,
  });
  assert.equal(wsl.checks.find((c) => c.id === 'os')?.status, 'warn');
  assert.ok(wsl.recommendedJobs <= 6);
});

test('generatePixelOsFiles includes all 5 user-supplied sources and reflects config choices', () => {
  const files = generatePixelOsFiles({
    ...DEFAULT_HOST_CONFIG,
    branch: 'sixteen',
    hwRevision: 'HW2',
    buildVariant: 'user',
    ccacheGb: 80,
    os: 'ubuntu-24',
    enableAppArmorFix: true,
    strategy: 'source',
  });

  assert.equal(files.length, 8);
  const setup = files.find((f) => f.id === 'setup')!;
  const backup = files.find((f) => f.id === 'backup')!;
  const sync = files.find((f) => f.id === 'sync')!;
  const build = files.find((f) => f.id === 'build')!;
  const manifest = files.find((f) => f.id === 'manifest')!;

  assert.ok(setup.content.includes('ccache -M 80G'));
  assert.ok(setup.content.includes('kernel.apparmor_restrict_unprivileged_userns=0'));
  assert.ok(backup.content.includes('innova10-HW2-'));
  assert.ok(backup.content.includes('nvram'));
  assert.ok(sync.content.includes('-b sixteen --git-lfs'));
  assert.ok(sync.content.includes('twrpdtgen/android_device_symphony_innova10'));
  assert.ok(build.content.includes('breakfast innova10 user'));
  assert.ok(manifest.content.includes('revision="sixteen"'));

  const bundle = buildAllInOneBundleScript(files, '~/pixelos');
  assert.ok(bundle.includes('01-setup-env.sh'));
  assert.ok(bundle.includes('05-flash-guide.sh'));
  assert.ok(bundle.includes('custom_innova10.mk'));

  assert.ok(INNOVA_10_SOURCES.length >= 6);
  assert.ok(INNOVA_10_SOURCES.some((s) => s.url.includes('mobiledokan.com')));
  assert.ok(INNOVA_10_SOURCES.some((s) => s.url.includes('pixelos.net')));
  assert.ok(INNOVA_10_SOURCES.some((s) => s.url.includes('twrpdtgen/android_device_symphony_innova10')));
  assert.ok(INNOVA_10_SOURCES.some((s) => s.url.includes('frtech.com')));
  assert.ok(INNOVA_10_SOURCES.some((s) => s.url.includes('romprovider.com')));
});
