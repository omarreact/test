export type PixelOsBranch = 'seventeen-qpr2' | 'sixteen' | 'fifteen';
export type BuildVariant = 'userdebug' | 'user' | 'eng';
export type HardwareRevision = 'HW1' | 'HW2';
export type HostOs = 'ubuntu-24' | 'ubuntu-22' | 'wsl2' | 'arch';
export type InstallStrategy = 'source' | 'gsi';

export interface HostMachineConfig {
  os: HostOs;
  ramGb: number;
  diskGb: number;
  cpuCores: number;
  ccacheGb: number;
  workDir: string;
  branch: PixelOsBranch;
  buildVariant: BuildVariant;
  hwRevision: HardwareRevision;
  enableAppArmorFix: boolean;
  strategy: InstallStrategy;
}

export interface ReadinessCheck {
  id: 'ram' | 'disk' | 'cpu' | 'os';
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface ReadinessReport {
  overall: 'ready' | 'marginal' | 'insufficient';
  recommendedJobs: number;
  recommendedSwapGb: number;
  checks: ReadinessCheck[];
}

export interface GeneratedFile {
  id: string;
  filename: string;
  label: string;
  description: string;
  language: 'bash' | 'xml' | 'makefile' | 'markdown';
  content: string;
}

export interface SourceLink {
  id: string;
  title: string;
  url: string;
  role: string;
  note: string;
}

export interface ChecklistItem {
  id: string;
  phase: 'Preparation' | 'Environment' | 'Build & Port' | 'Flash & Debug';
  title: string;
  detail: string;
}

export const INNOVA_10_SPECS = {
  name: 'Symphony Innova 10',
  codename: 'innova10',
  manufacturer: 'Symphony',
  soc: 'MediaTek MT6765 (Helio G35 / G37 family)',
  cpu: 'Octa-core Cortex-A53 (up to 2.3 GHz)',
  gpu: 'PowerVR GE8320',
  display: '6.6 in IPS LCD, 720 × 1600 (HD+)',
  memory: '4 GB RAM · 64 GB / 128 GB storage (microSD)',
  stockOs: 'Android 12',
  battery: '5050 mAh · 18W USB-C',
  scatterFile: 'MT6765_Android_scatter.txt',
  flashTool: 'SP Flash Tool (MediaTek VCOM / Preloader)',
  hwRevisions: ['HW1', 'HW2'] as HardwareRevision[],
  architecture: 'arm64 (64-bit)',
};

export const INNOVA_10_SOURCES: SourceLink[] = [
  {
    id: 'mobiledokan',
    title: 'MobileDokan — Symphony Innova 10 Specs',
    url: 'https://www.mobiledokan.com/mobile/symphony-innova-10',
    role: 'Hardware profile',
    note: 'Confirms MT6765 Helio G35, PowerVR GE8320, 720×1600 display, 4 GB RAM, 5050 mAh USB-C, Android 12.',
  },
  {
    id: 'pixelos-home',
    title: 'PixelOS Official Site',
    url: 'https://pixelos.net/',
    role: 'ROM project & releases',
    note: 'Official downloads and project overview. Note: Symphony Innova 10 has no official PixelOS maintainer build yet.',
  },
  {
    id: 'pixelos-guide',
    title: 'PixelOS Maintainers Build Guide',
    url: 'https://blog.pixelos.net/docs/maintainers/guide/building-pixelos',
    role: 'Build instructions',
    note: 'Canonical source sync (PixelOS-AOSP/android_manifest.git), Ubuntu dependencies, lunch/breakfast, and m pixelos.',
  },
  {
    id: 'twrpdtgen',
    title: 'GitHub — twrpdtgen/android_device_symphony_innova10',
    url: 'https://github.com/twrpdtgen/android_device_symphony_innova10',
    role: 'Recovery device tree',
    note: 'Auto-generated TWRP recovery tree only. Use as a partition/fstab reference—not a complete PixelOS ROM device tree.',
  },
  {
    id: 'frtech',
    title: 'FRTech Support Downloads (Folder 1481)',
    url: 'https://support.frtech.com/?a=downloads&b=folder&id=1481',
    role: 'Firmware mirror',
    note: 'Firmware archive source. Verify exact HW1 vs HW2 revision and file checksum before flashing.',
  },
  {
    id: 'romprovider',
    title: 'ROMProvider — Symphony Innova 10 Stock ROM',
    url: 'https://romprovider.com/symphony-innova-10-firmware-stock-rom-flash-file/',
    role: 'Stock ROM & SP Flash Tool',
    note: 'MediaTek scatter-based stock ROM package and VCOM driver recovery instructions for unbricking.',
  },
];

export const PIXELOS_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk-hw-rev',
    phase: 'Preparation',
    title: 'Confirm hardware revision (HW1 vs HW2)',
    detail: 'Check Settings → About phone / build string or recovery logs. Flashing the wrong revision causes bootloops or blank display.',
  },
  {
    id: 'chk-stock-rom',
    phase: 'Preparation',
    title: 'Download matching stock ROM & SP Flash Tool',
    detail: 'Save the scatter-based MT6765 firmware from ROMProvider or FRTech so you can always unbrick back to Android 12.',
  },
  {
    id: 'chk-backup-nvram',
    phase: 'Preparation',
    title: 'Back up NVRAM, NVDATA, boot, vbmeta, and preloader',
    detail: 'Run 02-backup-and-unlock.sh with mtkclient before touching the bootloader to protect IMEI and cellular calibration.',
  },
  {
    id: 'chk-unlock-bl',
    phase: 'Preparation',
    title: 'Enable OEM unlocking & unlock bootloader',
    detail: 'Back up personal data first—unlocking wipes userdata completely. Verify status via fastboot flashing get_unlock_ability.',
  },
  {
    id: 'chk-setup-env',
    phase: 'Environment',
    title: 'Install build dependencies & udev rules',
    detail: 'Run 01-setup-env.sh on Ubuntu 22.04/24.04 (or Arch/WSL2) to install JDK 21, git-lfs, repo, ccache, and MediaTek udev rules.',
  },
  {
    id: 'chk-sync-source',
    phase: 'Environment',
    title: 'Sync PixelOS manifest (Source Build path)',
    detail: 'Run 03-sync-pixelos.sh with at least 250–300 GB free SSD space. Skip this step if flashing a prebuilt ARM64 GSI.',
  },
  {
    id: 'chk-device-tree',
    phase: 'Build & Port',
    title: 'Adapt TWRP tree into a full ROM device + vendor tree',
    detail: 'Inspect twrpdtgen/android_device_symphony_innova10 fstab/board config, extract proprietary blobs from stock ROM, and supply kernel/dtb.',
  },
  {
    id: 'chk-build-rom',
    phase: 'Build & Port',
    title: 'Compile PixelOS target zip',
    detail: 'Run 04-build-pixelos.sh to execute lunch custom_innova10 and m pixelos. Fix missing SELinux denials or vendor HAL mismatches iteratively.',
  },
  {
    id: 'chk-flash',
    phase: 'Flash & Debug',
    title: 'Flash image with vbmeta verification disabled',
    detail: 'Follow 05-flash-guide.sh carefully for either PixelOS zip sideload or ARM64-ab GSI flashing, then format userdata.',
  },
  {
    id: 'chk-logcat',
    phase: 'Flash & Debug',
    title: 'Capture first-boot logs in LogBridge',
    detail: 'If stuck at boot logo or hitting crashes, plug in USB-C and switch to System Logs in LogBridge to inspect crash/system buffers.',
  },
];

export const DEFAULT_HOST_CONFIG: HostMachineConfig = {
  os: 'ubuntu-24',
  ramGb: 32,
  diskGb: 320,
  cpuCores: 12,
  ccacheGb: 50,
  workDir: '~/pixelos',
  branch: 'seventeen-qpr2',
  buildVariant: 'userdebug',
  hwRevision: 'HW1',
  enableAppArmorFix: true,
  strategy: 'gsi',
};

export function evaluateReadiness(cfg: HostMachineConfig): ReadinessReport {
  const safeRam = Math.max(1, cfg.ramGb);
  const safeDisk = Math.max(1, cfg.diskGb);
  const safeCores = Math.max(1, cfg.cpuCores);

  const isSource = cfg.strategy === 'source';
  const ramChecks = isSource
    ? safeRam >= 32
      ? { status: 'pass' as const, detail: `${safeRam} GB meets full PixelOS/Soong build comfort (64 GB ideal for large parallel builds).` }
      : safeRam >= 16
        ? { status: 'warn' as const, detail: `${safeRam} GB works with swap enabled and reduced parallel jobs to avoid OOM kills.` }
        : { status: 'fail' as const, detail: `${safeRam} GB is below the 16 GB minimum for AOSP/PixelOS source compilation.` }
    : { status: 'pass' as const, detail: `${safeRam} GB is plenty for GSI flashing, mtkclient backups, and ADB logcat debugging.` };

  const diskChecks = isSource
    ? safeDisk >= 300
      ? { status: 'pass' as const, detail: `${safeDisk} GB SSD covers repo sync, out/ artifacts, and ${cfg.ccacheGb} GB ccache.` }
      : safeDisk >= 200
        ? { status: 'warn' as const, detail: `${safeDisk} GB is tight; lower ccache and keep only one branch synced.` }
        : { status: 'fail' as const, detail: `${safeDisk} GB is insufficient for full PixelOS source (needs 250–300+ GB free).` }
    : safeDisk >= 30
      ? { status: 'pass' as const, detail: `${safeDisk} GB is enough for stock ROM backups, mtkclient dump, and GSI images.` }
      : { status: 'warn' as const, detail: `${safeDisk} GB may be tight for a full MT6765 super/userdata backup plus firmware archives.` };

  const cpuStatus = isSource
    ? safeCores >= 8
      ? 'pass'
      : safeCores >= 4
        ? 'warn'
        : 'fail'
    : 'pass';
  const cpuDetail = isSource
    ? safeCores >= 8
      ? `${safeCores} threads allow fast builds.`
      : `${safeCores} threads will work, but initial full builds can take several hours.`
    : `${safeCores} threads are more than enough for flashing and backup tools.`;

  const osCheck: ReadinessCheck =
    cfg.os === 'wsl2'
      ? {
          id: 'os',
          label: 'Host OS',
          status: 'warn',
          detail: 'WSL2 needs usbipd-win to pass USB-C / MediaTek BROM devices through, and ext4 storage inside Linux (not /mnt/c).',
        }
      : {
          id: 'os',
          label: 'Host OS',
          status: 'pass',
          detail:
            cfg.os === 'ubuntu-24'
              ? 'Ubuntu 24.04 LTS matches the official PixelOS guide (enable AppArmor nsjail fix).'
              : cfg.os === 'ubuntu-22'
                ? 'Ubuntu 22.04 LTS is well supported for AOSP and mtkclient USB workflows.'
                : 'Arch Linux works well with base-devel, jdk21-openjdk, and android-udev.',
        };

  const checks: ReadinessCheck[] = [
    { id: 'ram', label: 'Memory (RAM)', ...ramChecks },
    { id: 'disk', label: 'Free SSD Storage', ...diskChecks },
    { id: 'cpu', label: 'CPU Threads', status: cpuStatus, detail: cpuDetail },
    osCheck,
  ];

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');

  // Limit parallel jobs by RAM so Soong/clang doesn't OOM (roughly 2-3 GB per heavy job)
  const ramCappedJobs = Math.max(2, Math.floor(safeRam / 2.5));
  const recommendedJobs = isSource ? Math.min(safeCores, ramCappedJobs) : Math.min(safeCores, 8);
  const recommendedSwapGb = safeRam < 16 ? 32 : safeRam < 32 ? 16 : 8;

  return {
    overall: hasFail ? 'insufficient' : hasWarn ? 'marginal' : 'ready',
    recommendedJobs,
    recommendedSwapGb,
    checks,
  };
}

export function generatePixelOsFiles(cfg: HostMachineConfig): GeneratedFile[] {
  const readiness = evaluateReadiness(cfg);
  const workDir = cfg.workDir.trim() || '~/pixelos';
  const jobs = readiness.recommendedJobs;
  const hw = cfg.hwRevision;

  const pkgInstallBlock =
    cfg.os === 'arch'
      ? `sudo pacman -Syu --needed base-devel bc bison ccache curl flex gcc-multilib git git-lfs gnupg gperf \\
  jdk21-openjdk lib32-ncurses lib32-zlib lz4 ncurses openssl protobuf python python-pip repo \\
  rsync unzip zip android-tools android-udev libusb`
      : `sudo apt-get update && sudo apt-get install -y \\
  bc bison build-essential ccache curl flex g++-multilib gcc-multilib git git-lfs gnupg gperf \\
  lib32ncurses-dev lib32readline-dev lib32z1-dev libelf-dev liblz4-tool libncurses-dev libssl-dev \\
  libxml2 libxml2-utils lzop openjdk-21-jdk pngcrush protobuf-compiler python3 python3-pip \\
  python3-venv repo rsync unzip xsltproc zip zlib1g-dev android-sdk-platform-tools-common libusb-1.0-0-dev`;

  const appArmorLine =
    cfg.enableAppArmorFix && cfg.os === 'ubuntu-24'
      ? `\n# Ubuntu 24.04 AppArmor fix required for AOSP nsjail sandboxing\nsudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0\n`
      : '';

  const setupScript = `#!/usr/bin/env bash
# LogBridge generated environment setup for Symphony Innova 10 (innova10 / MT6765 / ${hw})
# Sources: https://blog.pixelos.net/docs/maintainers/guide/building-pixelos
set -euo pipefail

echo "==> Installing Android / PixelOS build and MediaTek flashing dependencies..."
${pkgInstallBlock}
${appArmorLine}
echo "==> Enabling git-lfs and configuring ccache (${cfg.ccacheGb} GB)..."
git lfs install
export USE_CCACHE=1
export CCACHE_EXEC="$(command -v ccache || true)"
if [ -n "$CCACHE_EXEC" ]; then
  ccache -M ${cfg.ccacheGb}G
  ccache -o compression=true
fi

echo "==> Setting up MediaTek / ADB / Fastboot udev rules..."
sudo tee /etc/udev/rules.d/51-innova10-mtk.rules >/dev/null <<'EOF'
# MediaTek Preloader / BROM
SUBSYSTEM=="usb", ATTR{idVendor}=="0e8d", MODE="0666", GROUP="plugdev"
# Google / Standard Android Fastboot & ADB
SUBSYSTEM=="usb", ATTR{idVendor}=="18d1", MODE="0666", GROUP="plugdev"
EOF
sudo udevadm control --reload-rules && sudo udevadm trigger

echo "==> Setting up isolated Python venv for mtkclient (backup & BROM recovery)..."
mkdir -p ${workDir}/tools
if [ ! -d ${workDir}/tools/mtkclient ]; then
  git clone https://github.com/bkerler/mtkclient.git ${workDir}/tools/mtkclient
fi
python3 -m venv ${workDir}/tools/mtkclient/.venv
${workDir}/tools/mtkclient/.venv/bin/pip install --upgrade pip
${workDir}/tools/mtkclient/.venv/bin/pip install -r ${workDir}/tools/mtkclient/requirements.txt

echo "==> Done. Re-plug your Symphony Innova 10 USB-C cable before running backups."
`;

  const backupScript = `#!/usr/bin/env bash
# SAFETY FIRST: Full MT6765 backup for Symphony Innova 10 (${hw}) before bootloader unlock
# Always keep a matching scatter-based stock ROM ready:
#   - https://romprovider.com/symphony-innova-10-firmware-stock-rom-flash-file/
#   - https://support.frtech.com/?a=downloads&b=folder&id=1481
set -euo pipefail

BACKUP_DIR="${workDir}/backups/innova10-${hw}-$(date +%Y%m%d-%H%M)"
MTK_PY="${workDir}/tools/mtkclient/.venv/bin/python"
MTK_CLI="${workDir}/tools/mtkclient/mtk.py"

mkdir -p "$BACKUP_DIR"

echo "==> Saving ADB device properties first (skip if phone cannot boot)..."
adb start-server || true
adb shell getprop > "$BACKUP_DIR/getprop.txt" 2>/dev/null || true
adb shell ls -l /dev/block/by-name > "$BACKUP_DIR/partitions.txt" 2>/dev/null || true

echo ""
echo "==> Power OFF your Symphony Innova 10 completely."
echo "==> Hold Volume Up + Volume Down and plug in the USB-C cable when prompted."
read -r -p "Press Enter to start mtkclient partition dump into $BACKUP_DIR..."

"$MTK_PY" "$MTK_CLI" r \\
  preloader,lk,lk2,nvram,nvdata,nvcfg,protect1,protect2,persist,proinfo,boot,dtbo,vbmeta,vbmeta_system,vbmeta_vendor,recovery \\
  "$BACKUP_DIR/preloader.bin,$BACKUP_DIR/lk.img,$BACKUP_DIR/lk2.img,$BACKUP_DIR/nvram.bin,$BACKUP_DIR/nvdata.img,$BACKUP_DIR/nvcfg.img,$BACKUP_DIR/protect1.img,$BACKUP_DIR/protect2.img,$BACKUP_DIR/persist.img,$BACKUP_DIR/proinfo.bin,$BACKUP_DIR/boot.img,$BACKUP_DIR/dtbo.img,$BACKUP_DIR/vbmeta.img,$BACKUP_DIR/vbmeta_system.img,$BACKUP_DIR/vbmeta_vendor.img,$BACKUP_DIR/recovery.img"

echo "==> Optional: Print GPT table for fstab / dynamic partition verification"
"$MTK_PY" "$MTK_CLI" printgpt | tee "$BACKUP_DIR/gpt.txt"

echo ""
echo "==> Backup complete! Store $BACKUP_DIR somewhere safe outside your build folder."
echo "==> Only AFTER verifying these files, unlock bootloader in fastboot mode:"
echo "      adb reboot bootloader"
echo "      fastboot flashing unlock"
`;

  const syncScript = `#!/usr/bin/env bash
# Sync PixelOS (${cfg.branch}) and prepare Symphony Innova 10 (${hw}) workspace
# Reference: https://blog.pixelos.net/docs/maintainers/guide/building-pixelos
set -euo pipefail

SRC_DIR="${workDir}/src"
mkdir -p "$SRC_DIR/.repo/local_manifests"
cd "$SRC_DIR"

echo "==> Initializing PixelOS manifest (branch: ${cfg.branch})..."
repo init -u https://github.com/PixelOS-AOSP/android_manifest.git -b ${cfg.branch} --git-lfs

echo "==> Tip: Copy roomservice.xml into $SRC_DIR/.repo/local_manifests/innova10.xml"
echo "==> Syncing source tree with ${jobs} parallel jobs..."
repo sync -c --force-sync --no-clone-bundle --no-tags -j${jobs}

echo "==> Cloning TWRP recovery tree for reference..."
mkdir -p device/symphony
if [ ! -d device/symphony/innova10-twrp ]; then
  git clone https://github.com/twrpdtgen/android_device_symphony_innova10.git device/symphony/innova10-twrp
fi

echo "==> Source sync complete."
echo "IMPORTANT: twrpdtgen/android_device_symphony_innova10 is a TWRP recovery tree ONLY."
echo "You must create a full ROM device tree in device/symphony/innova10 + vendor/symphony/innova10."
`;

  const localManifest = `<?xml version="1.0" encoding="UTF-8"?>
<!--
  Place at: ${workDir}/src/.repo/local_manifests/innova10.xml
  NOTE: twrpdtgen/android_device_symphony_innova10 is an auto-generated TWRP tree.
  Do NOT build PixelOS directly from the TWRP path; clone it as a reference and
  replace the commented entries below once you push your ROM device/vendor/kernel repos.
-->
<manifest>
  <project
    path="device/symphony/innova10-twrp"
    name="twrpdtgen/android_device_symphony_innova10"
    remote="github"
    revision="main" />

  <!--
  <project
    path="device/symphony/innova10"
    name="YOUR_GITHUB_USER/android_device_symphony_innova10"
    remote="github"
    revision="${cfg.branch}" />

  <project
    path="vendor/symphony/innova10"
    name="YOUR_GITHUB_USER/proprietary_vendor_symphony_innova10"
    remote="github"
    revision="${cfg.branch}" />

  <project
    path="kernel/symphony/mt6765"
    name="YOUR_GITHUB_USER/android_kernel_symphony_mt6765"
    remote="github"
    revision="${cfg.branch}" />
  -->
</manifest>
`;

  const productMakefile = `# Starter product makefile for PixelOS on Symphony Innova 10 (${hw})
# Save at: ${workDir}/src/device/symphony/innova10/custom_innova10.mk
# Verify every partition size & kernel/dtb path against your extracted ${hw} stock ROM.

# Inherit common 64-bit phone configuration
$(call inherit-product, $(SRC_TARGET_DIR)/product/core_64_bit.mk)
$(call inherit-product, $(SRC_TARGET_DIR)/product/full_base_telephony.mk)

# Inherit PixelOS common configuration
$(call inherit-product, vendor/custom/config/common_full_phone.mk)

# Inherit device hardware config (create device.mk using twrpdtgen + stock ROM props)
$(call inherit-product, device/symphony/innova10/device.mk)

# Inherit proprietary vendor blobs extracted from matching ${hw} firmware
$(call inherit-product-if-exists, vendor/symphony/innova10/innova10-vendor.mk)

# Display density for 6.6" 720x1600 IPS LCD (~266 ppi)
PRODUCT_AAPT_CONFIG := normal
PRODUCT_AAPT_PREF_CONFIG := xhdpi

# Device identifiers
PRODUCT_NAME := custom_innova10
PRODUCT_DEVICE := innova10
PRODUCT_BRAND := Symphony
PRODUCT_MODEL := Innova 10
PRODUCT_MANUFACTURER := Symphony

# Update build fingerprint from your actual ${hw} getprop.txt backup!
# PRODUCT_BUILD_PROP_OVERRIDES += \\
#   PRIVATE_BUILD_DESC="..."
`;

  const buildScript = `#!/usr/bin/env bash
# Build PixelOS (${cfg.branch}) for Symphony Innova 10 (innova10 / ${hw})
set -euo pipefail

cd "${workDir}/src"

export USE_CCACHE=1
export CCACHE_EXEC="$(command -v ccache || true)"
export _JAVA_OPTIONS="-Xmx${Math.max(4, Math.min(16, Math.floor(cfg.ramGb * 0.4)))}g"

if [ ! -f device/symphony/innova10/custom_innova10.mk ]; then
  echo "ERROR: Full ROM device tree missing at device/symphony/innova10/custom_innova10.mk"
  echo "Adapt the reference TWRP tree + stock vendor blobs first, then re-run this script."
  exit 1
fi

source build/envsetup.sh

# PixelOS target selection (${cfg.buildVariant})
breakfast innova10 ${cfg.buildVariant} || lunch custom_innova10-${cfg.buildVariant}

echo "==> Starting PixelOS build with -j${jobs} (RAM: ${cfg.ramGb} GB)..."
m pixelos -j${jobs}

echo "==> Build output:"
ls -lh out/target/product/innova10/*.zip || true
`;

  const flashScript = `#!/usr/bin/env bash
# Flashing guide/helper for Symphony Innova 10 (MT6765 / ${hw})
# Supports BOTH:
#   1) Custom-built PixelOS ROM zip (adb sideload)
#   2) Project Treble ARM64-ab GSI system.img (fastbootd)
#
# CRITICAL: Verify you already backed up nvram/nvdata/boot/vbmeta via 02-backup-and-unlock.sh!
set -euo pipefail

MODE="\${1:-help}"
IMAGE_PATH="\${2:-}"
VBMETA_PATH="\${3:-}"

case "$MODE" in
  sideload)
    if [ -z "$IMAGE_PATH" ] || [ ! -f "$IMAGE_PATH" ]; then
      echo "Usage: ./05-flash-guide.sh sideload <path/to/PixelOS_innova10.zip>"
      exit 1
    fi
    echo "==> Boot your Innova 10 into recovery -> Apply Update -> Apply from ADB"
    read -r -p "Press Enter when waiting in sideload mode..."
    adb sideload "$IMAGE_PATH"
    echo "==> Perform Factory Reset / Format Data in recovery, then reboot."
    ;;

  gsi)
    if [ -z "$IMAGE_PATH" ] || [ ! -f "$IMAGE_PATH" ]; then
      echo "Usage: ./05-flash-guide.sh gsi <path/to/system.img> [path/to/stock-vbmeta.img]"
      exit 1
    fi
    echo "==> Rebooting to fastbootd (userspace fastboot for dynamic super partitions)..."
    adb reboot fastboot || true
    echo "==> Checking fastboot connectivity..."
    fastboot devices
    if [ -n "$VBMETA_PATH" ] && [ -f "$VBMETA_PATH" ]; then
      echo "==> Disabling verified boot with matching stock vbmeta (${hw})..."
      fastboot --disable-verity --disable-verification flash vbmeta "$VBMETA_PATH"
    fi
    echo "==> Clearing product logical partition if needed for space, then flashing system..."
    fastboot delete-logical-partition product_a 2>/dev/null || true
    fastboot flash system "$IMAGE_PATH"
    echo "==> Wiping userdata (mandatory for clean first boot)..."
    fastboot -w
    echo "==> Rebooting! If it bootloops, capture logs in LogBridge over USB-C."
    fastboot reboot
    ;;

  *)
    cat <<'EOF'
Symphony Innova 10 (innova10) Flashing Helper

Usage:
  ./05-flash-guide.sh sideload <PixelOS_innova10.zip>
  ./05-flash-guide.sh gsi <arm64_ab_system.img> [stock_vbmeta.img]

Recovery / Unbrick (if bootloop or hard brick):
  Use SP Flash Tool with your matching ${hw} MT6765_Android_scatter.txt
  from ROMProvider or FRTech and MediaTek VCOM drivers in "Download Only" mode.
EOF
    ;;
esac
`;

  const readme = `# Symphony Innova 10 — PixelOS Dev Environment (${hw})

Generated for **Symphony Innova 10** (\`innova10\`, MediaTek MT6765 / Helio G35–G37, Android 12 stock).

## Important Reality Check
- **No official PixelOS maintainer build exists** for \`innova10\` yet.
- \`twrpdtgen/android_device_symphony_innova10\` is an **auto-generated TWRP recovery tree only** — it cannot compile a full PixelOS ROM by itself without creating a ROM device tree, extracting vendor blobs from matching \`${hw}\` stock firmware, and providing kernel/DTB sources or prebuilts.
- **Recommended first milestone:** Back up NVRAM/stock partitions with \`mtkclient\`, unlock bootloader, and test a **Project Treble ARM64-ab GSI** before investing 300+ GB SSD and hours into a full source port.

## File Order
1. \`01-setup-env.sh\` — Ubuntu/Arch deps, ccache (${cfg.ccacheGb} GB), udev rules, \`mtkclient\` venv.
2. \`02-backup-and-unlock.sh\` — Safe MT6765 partition backup (\`nvram\`, \`nvdata\`, \`boot\`, \`vbmeta\`, \`preloader\`).
3. \`03-sync-pixelos.sh\` — \`repo init\` (\`${cfg.branch}\`) & sync (${jobs} jobs) + TWRP reference clone.
4. \`innova10.xml\` — Place in \`${workDir}/src/.repo/local_manifests/innova10.xml\`.
5. \`custom_innova10.mk\` — Starter product makefile for \`device/symphony/innova10/\`.
6. \`04-build-pixelos.sh\` — Runs \`breakfast innova10 ${cfg.buildVariant}\` and \`m pixelos -j${jobs}\`.
7. \`05-flash-guide.sh\` — Sideload ROM zip or flash ARM64-ab GSI with \`vbmeta\` handling.

## Debugging Boot Issues
Return to **LogBridge → System Logs** and connect over USB-C (or drop a saved \`adb logcat\` dump) to inspect fatal crashes, missing vendor HALs, and SELinux denials.
`;

  return [
    {
      id: 'setup',
      filename: '01-setup-env.sh',
      label: '01. Setup Env',
      description: 'Installs PixelOS build dependencies, JDK 21, ccache, MediaTek udev rules, and mtkclient.',
      language: 'bash',
      content: setupScript,
    },
    {
      id: 'backup',
      filename: '02-backup-and-unlock.sh',
      label: '02. Backup & Unlock',
      description: `Dumps MT6765 (${hw}) partitions including nvram/nvdata/vbmeta before unlocking bootloader.`,
      language: 'bash',
      content: backupScript,
    },
    {
      id: 'sync',
      filename: '03-sync-pixelos.sh',
      label: '03. Sync PixelOS',
      description: `Initializes PixelOS-AOSP/android_manifest.git (${cfg.branch}) and clones the TWRP reference tree.`,
      language: 'bash',
      content: syncScript,
    },
    {
      id: 'manifest',
      filename: 'innova10.xml',
      label: 'Local Manifest',
      description: 'Place in .repo/local_manifests/innova10.xml to track reference and custom device/vendor repos.',
      language: 'xml',
      content: localManifest,
    },
    {
      id: 'makefile',
      filename: 'custom_innova10.mk',
      label: 'Product Makefile',
      description: 'Starter PixelOS product definition for Symphony Innova 10 (720×1600 xhdpi, arm64).',
      language: 'makefile',
      content: productMakefile,
    },
    {
      id: 'build',
      filename: '04-build-pixelos.sh',
      label: '04. Build PixelOS',
      description: `Compiles custom_innova10-${cfg.buildVariant} using -j${jobs} capped safely for ${cfg.ramGb} GB RAM.`,
      language: 'bash',
      content: buildScript,
    },
    {
      id: 'flash',
      filename: '05-flash-guide.sh',
      label: '05. Flash Helper',
      description: 'Flashes either a compiled PixelOS zip via sideload or a Project Treble ARM64-ab GSI.',
      language: 'bash',
      content: flashScript,
    },
    {
      id: 'readme',
      filename: 'README.md',
      label: 'README',
      description: 'Complete overview, hardware caveats, and recommended workflow order.',
      language: 'markdown',
      content: readme,
    },
  ];
}

export function buildAllInOneBundleScript(files: GeneratedFile[], workDir: string): string {
  const dir = `${workDir.trim() || '~/pixelos'}/innova10-devkit`;
  const blocks = files.map((file) => {
    const marker = `EOF_${file.id.toUpperCase()}`;
    return `cat <<'${marker}' > "${dir}/${file.filename}"\n${file.content}\n${marker}`;
  });
  return `#!/usr/bin/env bash
# Single-command unpacker that creates your complete Symphony Innova 10 PixelOS devkit
set -euo pipefail
mkdir -p "${dir}"

${blocks.join('\n\n')}

chmod +x "${dir}"/*.sh
echo "==> Created complete devkit in ${dir}"
ls -la "${dir}"
`;
}

export function loadPixelOsState(): { config: HostMachineConfig; checkedIds: string[] } {
  try {
    const rawCfg = window.localStorage.getItem('logbridge_pixelos_cfg_v1');
    const rawChk = window.localStorage.getItem('logbridge_pixelos_chk_v1');
    return {
      config: rawCfg ? { ...DEFAULT_HOST_CONFIG, ...JSON.parse(rawCfg) } : DEFAULT_HOST_CONFIG,
      checkedIds: rawChk && Array.isArray(JSON.parse(rawChk)) ? JSON.parse(rawChk) : [],
    };
  } catch {
    return { config: DEFAULT_HOST_CONFIG, checkedIds: [] };
  }
}

export function savePixelOsConfig(config: HostMachineConfig): void {
  try {
    window.localStorage.setItem('logbridge_pixelos_cfg_v1', JSON.stringify(config));
  } catch {
    // Ignore storage failures
  }
}

export function savePixelOsChecklist(checkedIds: string[]): void {
  try {
    window.localStorage.setItem('logbridge_pixelos_chk_v1', JSON.stringify(checkedIds));
  } catch {
    // Ignore storage failures
  }
}
