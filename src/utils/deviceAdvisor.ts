import type { DeviceInfo } from '../types/logs';
import type { PixelOsBranch } from './pixelosEnv';

export type SupportTier = 'official' | 'gsi-recommended' | 'custom-port';
export type ChipVendor = 'mediatek' | 'qualcomm' | 'unisoc' | 'tensor' | 'exynos' | 'unknown';

export interface DeviceAssessment {
  deviceLabel: string;
  codename: string;
  chipVendor: ChipVendor;
  chipLabel: string;
  backupTool: string;
  trebleReady: boolean | null;
  dynamicPartitions: boolean | null;
  supportTier: SupportTier;
  headline: string;
  plainSummary: string;
  bestOptionTitle: string;
  bestOptionSteps: string[];
  officialUrl?: string;
  needsAiPrompt: boolean;
  recommendedBranch: PixelOsBranch;
}

export interface ParsedAiBlueprint {
  codename?: string;
  branch?: PixelOsBranch;
  deviceRepo?: string;
  vendorRepo?: string;
  kernelRepo?: string;
  customScript?: string;
  notes?: string;
  summary: string;
}

// Curated quick-reference list of popular PixelOS-supported codenames.
// Always link users to https://pixelos.net/download for the live authoritative list.
const KNOWN_OFFICIAL_CODENAMES = new Set<string>([
  'oriole', 'raven', 'bluejay', 'panther', 'cheetah', 'lynx', 'felix',
  'shiba', 'husky', 'akita', 'tokay', 'caiman', 'komodo', 'comet',
  'redfin', 'bramble', 'barbet', 'sunfish', 'flame', 'coral',
  'marble', 'alioth', 'munch', 'vayu', 'surya', 'sweet', 'sweetin',
  'lisa', 'mona', 'haydn', 'venus', 'star', 'apollo', 'ginkgo',
  'instantnoodle', 'instantnoodlep', 'kebab', 'lemonade', 'lemonadep',
  'martini', 'spacewar', 'pong', 'pacman', 'beryllium', 'davinci',
  'raphael', 'phoenix', 'garnet', 'peridot', 'vermeer', 'mondrian',
]);

export function detectChipVendor(device: DeviceInfo): { vendor: ChipVendor; label: string; backupTool: string } {
  const props = device.rawProps ?? {};
  const haystack = [
    props['ro.hardware'],
    props['ro.board.platform'],
    props['ro.soc.manufacturer'],
    props['ro.soc.model'],
    props['ro.product.board'],
    device.model,
    device.device,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (haystack.includes('mt6') || haystack.includes('mt8') || haystack.includes('mediatek') || haystack.includes('helio') || haystack.includes('dimensity')) {
    const codeMatch = haystack.match(/mt\d{4}[a-z]?/);
    return {
      vendor: 'mediatek',
      label: codeMatch ? `MediaTek (${codeMatch[0].toUpperCase()})` : 'MediaTek',
      backupTool: 'mtkclient (BROM backup of nvram, nvdata, boot, vbmeta)',
    };
  }

  if (haystack.includes('unisoc') || haystack.includes('spreadtrum') || haystack.includes('ums') || haystack.includes('sc98')) {
    return {
      vendor: 'unisoc',
      label: 'Unisoc / Spreadtrum',
      backupTool: 'spd_dump or ResearchDownload PAC firmware backup',
    };
  }

  if (haystack.includes('tensor') || haystack.includes('gs101') || haystack.includes('gs201') || haystack.includes('zuma')) {
    return {
      vendor: 'tensor',
      label: 'Google Tensor',
      backupTool: 'Official factory image + fastboot flashing',
    };
  }

  if (haystack.includes('exynos') || haystack.includes('s5e')) {
    return {
      vendor: 'exynos',
      label: 'Samsung Exynos',
      backupTool: 'Odin / Heimdall stock firmware backup',
    };
  }

  if (haystack.includes('qcom') || haystack.includes('qualcomm') || haystack.includes('sm8') || haystack.includes('sm7') || haystack.includes('sm6') || haystack.includes('sdm') || haystack.includes('snapdragon')) {
    return {
      vendor: 'qualcomm',
      label: 'Qualcomm Snapdragon',
      backupTool: 'Fastboot partition dump / EDL backup (persist, modem, boot)',
    };
  }

  return {
    vendor: 'unknown',
    label: props['ro.board.platform'] || 'Unknown chipset',
    backupTool: 'Stock firmware backup from manufacturer before unlocking',
  };
}

export function assessDeviceForPixelOs(device: DeviceInfo): DeviceAssessment {
  const props = device.rawProps ?? {};
  const codename = (device.device || props['ro.product.device'] || props['ro.build.product'] || device.model)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '') || 'unknown';
  const deviceLabel = `${device.manufacturer !== 'Unknown' ? `${device.manufacturer} ` : ''}${device.model}`.trim();

  const chip = detectChipVendor(device);
  const trebleProp = props['ro.treble.enabled'];
  const trebleReady = trebleProp === 'true' ? true : trebleProp === 'false' ? false : Number(device.sdkVersion) >= 27 ? true : null;

  const dynProp = props['ro.boot.dynamic_partitions'];
  const dynamicPartitions = dynProp === 'true' ? true : dynProp === 'false' ? false : Number(device.sdkVersion) >= 29 ? true : null;

  const isOfficial = KNOWN_OFFICIAL_CODENAMES.has(codename);

  if (isOfficial) {
    return {
      deviceLabel,
      codename,
      chipVendor: chip.vendor,
      chipLabel: chip.label,
      backupTool: chip.backupTool,
      trebleReady,
      dynamicPartitions,
      supportTier: 'official',
      headline: `Official PixelOS build likely available for ${deviceLabel}`,
      plainSummary:
        'Your phone codename matches the official PixelOS supported device list. You do not need to compile from scratch—just download the ready-made ROM and flash it safely.',
      bestOptionTitle: 'Use Official PixelOS Download',
      bestOptionSteps: [
        'Confirm your exact codename and download the latest build from pixelos.net/download.',
        'Back up personal data, enable OEM Unlocking, and unlock the bootloader.',
        'Flash PixelOS recovery, sideload the ZIP package, wipe data, and reboot.',
      ],
      officialUrl: `https://pixelos.net/download/${codename}`,
      needsAiPrompt: false,
      recommendedBranch: 'seventeen-qpr2',
    };
  }

  const isInnova10 = codename.includes('innova10') || device.model.toLowerCase().includes('innova 10');

  if (trebleReady !== false) {
    return {
      deviceLabel,
      codename: isInnova10 ? 'innova10' : codename,
      chipVendor: isInnova10 ? 'mediatek' : chip.vendor,
      chipLabel: isInnova10 ? 'MediaTek MT6765 (Helio G35/G37)' : chip.label,
      backupTool: isInnova10 ? 'mtkclient (BROM backup of nvram, nvdata, boot, vbmeta)' : chip.backupTool,
      trebleReady,
      dynamicPartitions,
      supportTier: 'gsi-recommended',
      headline: `No official PixelOS build found for ${deviceLabel}`,
      plainSummary:
        'This phone does not appear on our official PixelOS list, so the easiest and safest path for most users is flashing a Project Treble ARM64 GSI. If you want a true custom PixelOS ROM, copy the AI prompt below to generate a starter device tree.',
      bestOptionTitle: 'Recommended: Try ARM64 GSI First (or AI-Assisted Port)',
      bestOptionSteps: [
        'Save a full backup of stock firmware and IMEI/NVRAM partitions before unlocking.',
        'Unlock the bootloader and test an ARM64-ab GSI system image via fastbootd.',
        'Optional: Copy the generated AI Build Prompt, paste the AI reply back into LogBridge, and download your custom build kit.',
      ],
      needsAiPrompt: true,
      recommendedBranch: 'sixteen',
    };
  }

  return {
    deviceLabel,
    codename,
    chipVendor: chip.vendor,
    chipLabel: chip.label,
    backupTool: chip.backupTool,
    trebleReady,
    dynamicPartitions,
    supportTier: 'custom-port',
    headline: `Custom PixelOS port required for ${deviceLabel}`,
    plainSummary:
      'Project Treble was not detected on this device, so a generic GSI will likely not boot. Use the generated AI prompt to scaffold a dedicated PixelOS device tree and build scripts.',
    bestOptionTitle: 'Generate Custom PixelOS Source Port',
    bestOptionSteps: [
      'Back up stock ROM partitions and extract proprietary vendor blobs.',
      'Copy the AI prompt below to build device/vendor/kernel setup files.',
      'Import the AI blueprint back into PixelOS Builder to download your scripts.',
    ],
    needsAiPrompt: true,
    recommendedBranch: 'fifteen',
  };
}

export function generateAiPortingPrompt(device: DeviceInfo, assessment: DeviceAssessment): string {
  const isInnova10 = assessment.codename === 'innova10';
  const props = device.rawProps ?? {};
  const fingerprint = props['ro.build.fingerprint'] || device.buildId || 'unknown';
  const abi = device.abi || props['ro.product.cpu.abi'] || 'arm64-v8a';

  return `You are an expert Android ROM maintainer specializing in PixelOS (AOSP) bring-up.

My connected phone does NOT have an official PixelOS build yet. Please generate a starter PixelOS porting blueprint AND safe setup/build instructions tailored for this exact device:

DEVICE FACTS
- Device Name: ${assessment.deviceLabel}
- Codename: ${assessment.codename}
- Chipset / Platform: ${assessment.chipLabel}
- Architecture / ABI: ${abi}
- Stock Android Version: ${device.androidVersion} (API ${device.sdkVersion})
- Build Fingerprint / ID: ${fingerprint}
- Project Treble: ${assessment.trebleReady === true ? 'Enabled' : assessment.trebleReady === false ? 'Not detected' : 'Verify with Treble Info'}
- Dynamic Partitions: ${assessment.dynamicPartitions === true ? 'Yes (super partition)' : assessment.dynamicPartitions === false ? 'No (legacy)' : 'Verify in fastbootd'}
- Recommended Backup Tool: ${assessment.backupTool}
${isInnova10 ? `- Known Reference TWRP Tree: https://github.com/twrpdtgen/android_device_symphony_innova10 (TWRP only — adapt to full ROM tree)\n- Known Stock Firmware Sources: ROMProvider / FRTech (verify HW1 vs HW2 revision carefully!)` : ''}

WHAT I NEED FROM YOU
1. Confirm the safest backup steps before unlocking the bootloader so IMEI/NVRAM is protected.
2. Provide a starter PixelOS device tree layout:
   - custom_${assessment.codename}.mk
   - BoardConfig.mk highlights (partition sizes, kernel/dtb, avb/vbmeta flags)
   - extract-files.sh guidance for pulling proprietary blobs from stock firmware
3. Recommend whether to test an ARM64-ab GSI first or jump straight to a full PixelOS source build (${assessment.recommendedBranch}).
4. Include this exact JSON block at the END of your answer so I can paste it directly back into my LogBridge app to load the blueprint automatically:

\`\`\`json
{
  "codename": "${assessment.codename}",
  "branch": "${assessment.recommendedBranch}",
  "deviceRepo": "https://github.com/YOUR_USER/android_device_${device.manufacturer.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'vendor'}_${assessment.codename}",
  "vendorRepo": "https://github.com/YOUR_USER/proprietary_vendor_${device.manufacturer.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'vendor'}_${assessment.codename}",
  "kernelRepo": "https://github.com/YOUR_USER/android_kernel_${assessment.chipVendor}_${assessment.codename}",
  "notes": "Brief summary of key warnings (hardware revisions, vbmeta, blobs needed)",
  "customScript": "#!/usr/bin/env bash\\n# Paste any device-specific build/flash commands here"
}
\`\`\``;
}

export function parseAiBlueprint(rawText: string): { blueprint: ParsedAiBlueprint | null; error: string | null } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { blueprint: null, error: 'Paste an AI response (JSON block or shell script) first.' };
  }

  // 1) Try to extract a ```json ... ``` fenced block or raw JSON object
  const jsonFence = trimmed.match(/```json\s*([\s\S]*?)```/i);
  const candidateJson = jsonFence ? jsonFence[1].trim() : trimmed.startsWith('{') ? trimmed : null;

  if (candidateJson) {
    try {
      const parsed = JSON.parse(candidateJson) as Record<string, unknown>;
      const validBranch =
        parsed.branch === 'seventeen-qpr2' || parsed.branch === 'sixteen' || parsed.branch === 'fifteen'
          ? (parsed.branch as PixelOsBranch)
          : undefined;
      const bp: ParsedAiBlueprint = {
        codename: typeof parsed.codename === 'string' ? parsed.codename.trim() : undefined,
        branch: validBranch,
        deviceRepo: typeof parsed.deviceRepo === 'string' ? parsed.deviceRepo.trim() : undefined,
        vendorRepo: typeof parsed.vendorRepo === 'string' ? parsed.vendorRepo.trim() : undefined,
        kernelRepo: typeof parsed.kernelRepo === 'string' ? parsed.kernelRepo.trim() : undefined,
        customScript: typeof parsed.customScript === 'string' ? parsed.customScript : undefined,
        notes: typeof parsed.notes === 'string' ? parsed.notes.trim() : undefined,
        summary: `Connected AI blueprint${typeof parsed.codename === 'string' ? ` for ${parsed.codename}` : ''}${validBranch ? ` (${validBranch})` : ''}.`,
      };
      return { blueprint: bp, error: null };
    } catch {
      // Fall through to shell-script / plain-text extraction
    }
  }

  // 2) Try to detect a shell script fenced block or raw bash content
  const shFence = trimmed.match(/```(?:bash|sh|shell)\s*([\s\S]*?)```/i);
  const scriptContent = shFence ? shFence[1].trim() : trimmed.includes('#!/usr/bin/env bash') || trimmed.includes('repo init') || trimmed.includes('fastboot ') ? trimmed : null;

  if (scriptContent) {
    const branchMatch = scriptContent.match(/-b\s+(seventeen-qpr2|sixteen|fifteen)/);
    return {
      blueprint: {
        branch: branchMatch ? (branchMatch[1] as PixelOsBranch) : undefined,
        customScript: scriptContent,
        summary: 'Imported custom build script from AI response.',
      },
      error: null,
    };
  }

  return {
    blueprint: null,
    error: 'Could not find a JSON blueprint block or bash script in the pasted text. Copy the AI response including the ```json block.',
  };
}
