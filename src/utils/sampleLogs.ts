import type { DeviceInfo, LogEntry } from '../types/logs';
import { parseLogcatText } from './logcatParser';

export const SAMPLE_DEVICE_INFO: DeviceInfo = {
  serial: 'SAMPLE-4A12E908',
  model: 'Pixel 8 Pro (Sample)',
  manufacturer: 'Google',
  brand: 'google',
  device: 'husky',
  androidVersion: '15',
  sdkVersion: '35',
  buildId: 'AP3A.241105.008',
  securityPatch: '2026-11-05',
  abi: 'arm64-v8a',
  batteryLevel: '74%',
  batteryStatus: 'Charging via USB-C',
  memoryTotal: '11.4 GB',
  memoryAvailable: '4.2 GB',
  uptime: '18h 42m',
  storageInfo: '96.4 GB / 256 GB used',
  isSample: true,
};

export const SAMPLE_LOGCAT_RAW = `--------- beginning of system
12-23 12:38:02.114  1482  1509 I SystemServer: StartServices completed in 618ms
12-23 12:38:02.288  1482  1521 I ActivityManager: Start proc 8941:com.android.settings/1000 for activity {com.android.settings/.Settings}
12-23 12:38:04.901  1482  1640 I PowerManagerService: Going to sleep due to timeout (uid 1000)
12-23 12:38:06.102  1482  1544 I BatteryService: USB charging connected: voltage=5040mV current=1480mA temp=312
12-23 12:38:07.419  1482  1620 I UsbDeviceManager: Set USB functions: mtp,adb (currentConfig=adb)
12-23 12:38:07.425  1482  1620 I AdbService: USB debugging authorization verified for host key LogBridge
12-23 12:38:09.118  1482  1732 W ThermalService: Skin sensor thermal status elevated to MODERATE (38.4C)
12-23 12:38:11.004  1482  1810 I ConnectivityService: NetworkAgentInfo [WIFI () - 104] CONNECTED (validated)
12-23 12:38:14.773  1482  1521 W ActivityManager: Slow operation: 74ms so far, now at startProcess: returned from zygote
12-23 12:38:18.210  1482  1904 I NotificationService: enqueueToast pkg=com.android.systemui tag=usb_connected
12-23 12:38:22.456  1482  1588 D WindowManager: Relayout Window{b8a42e u0 StatusBar}: frame=[0,0][1344,116]
12-23 12:38:25.102  1482  1602 I PackageManager: Dexopt background check skipped: device is charging
12-23 12:38:29.882  1482  1640 I PowerManagerService: Waking up from Doze (uid 1000, reason=WAKE_REASON_PLUGGED_IN)
12-23 12:38:34.129  1482  1521 E ActivityManager: ANR in com.example.fieldcam (com.example.fieldcam/.CaptureActivity)
    Reason: Input dispatching timed out (Application does not have a focused window)
    Load: 2.14 / 1.98 / 1.42
12-23 12:38:38.550  1482  1588 W WindowManager: Failed looking up window session=Session{44a1c} callers=com.android.server.wm.WindowManagerService.windowForClientLocked:5912
12-23 12:38:42.011  1482  1620 D UsbPortManager: port0 connected=true mode=ufp dataRole=device powerRole=sink
12-23 12:38:46.390  1482  1521 I ActivityManager: Process com.example.fieldcam (pid 9102) has died: fore TOP
--------- beginning of main
12-23 12:38:03.044  8941  8941 V SettingsApp: Initializing preference screen: development_settings
12-23 12:38:03.118  8941  8960 D OpenGLRenderer: HWUI - treat SMPTE_170M as sRGB
12-23 12:38:03.402  2310  2344 I SurfaceFlinger: Display 4619827259835644672 HWC active config changed: 120Hz
12-23 12:38:05.812  8941  8941 I Choreographer: Skipped 31 frames! The application may be doing too much work on its main thread.
12-23 12:38:08.994  4122  4198 D OkHttp: --> GET https://api.example.org/v2/sync/status
12-23 12:38:09.188  4122  4198 W OkHttp: <-- 429 Too Many Requests (194ms) — backing off for 4s
12-23 12:38:10.512  3105  3105 I Zygote: Process 9102 created for com.example.fieldcam
12-23 12:38:12.008  9102  9140 D CameraX: Opening camera id=0 (back wide, 12MP stream)
12-23 12:38:12.641  9102  9140 W CameraDevice: Session configuration took 342ms (threshold 250ms)
12-23 12:38:15.220  9102  9102 I art: Background concurrent mark compact GC freed 24MB AllocSpace bytes, 44% free, 38MB/68MB
12-23 12:38:17.885  4122  4198 E SyncWorker: Failed to upload telemetry batch #44 after 3 retries: SocketTimeoutException
12-23 12:38:20.411  2140  2188 D AudioFlinger: mixer(0x7c2010) throttle end: throttle time(18)
12-23 12:38:23.095  5022  5061 I LocationManager: Passive provider update received (accuracy=4.2m)
12-23 12:38:27.431  6104  6120 D BluetoothGatt: onClientConnectionState() - status=0 clientIf=7 connected=true
12-23 12:38:30.912  2310  2344 V SurfaceFlinger: CompositionEngine layer list locked for frame 98412
12-23 12:38:31.504  9102  9165 E MediaCodec: configure failed with err 0xfffffc0e (codec=c2.exynos.hevc.encoder)
12-23 12:38:36.220  4122  4198 I SyncWorker: Connectivity restored; resuming pending queue (2 items)
12-23 12:38:40.715  8941  8941 D SettingsApp: User opened System -> Developer options -> Bug report
12-23 12:38:44.918  2401  2455 W SensorService: High-frequency gyro listener requested by uid 10284 (200Hz)
12-23 12:38:48.110  2310  2344 D SurfaceFlinger: VSync offset adjusted by -0.4ms
--------- beginning of crash
12-23 12:38:46.284  9102  9165 F AndroidRuntime: FATAL EXCEPTION: EncoderThread
    Process: com.example.fieldcam, PID: 9102
    java.lang.IllegalStateException: Failed to allocate graphic buffer for HEVC frame (width=3840 height=2160)
    at android.media.MediaCodec.native_configure(Native Method)
    at android.media.MediaCodec.configure(MediaCodec.java:2284)
    at com.example.fieldcam.VideoEncoder.prepare(VideoEncoder.kt:118)
    at com.example.fieldcam.CaptureActivity.startRecording(CaptureActivity.kt:84)
    at android.os.Handler.dispatchMessage(Handler.java:107)
    Caused by: android.os.DeadObjectException: Transaction failed on small parcel
    at android.os.BinderProxy.transact(Native Method)
    ... 4 more
--------- beginning of events
12-23 12:38:02.180  1482  1521 I am_proc_start: [0,8941,1000,com.android.settings,top-activity,{com.android.settings/.Settings}]
12-23 12:38:06.110  1482  1544 I battery_level: [74,5040,312]
12-23 12:38:10.558  1482  1521 I am_proc_start: [0,9102,10284,com.example.fieldcam,top-activity,{com.example.fieldcam/.CaptureActivity}]
12-23 12:38:34.140  1482  1521 I am_anr: [0,9102,com.example.fieldcam,6849669,Input dispatching timed out]
12-23 12:38:46.301  1482  1521 I am_crash: [9102,0,com.example.fieldcam,6849669,java.lang.IllegalStateException,Failed to allocate graphic buffer,MediaCodec.java,2284]
--------- beginning of radio
12-23 12:38:08.012  2910  2950 D RILJ: [0412]> GET_SIGNAL_STRENGTH [SUB0]
12-23 12:38:08.041  2910  2988 D RILJ: [0412]< GET_SIGNAL_STRENGTH {mSignalStrength=SignalStrength:{mCdma=invalid,mGsm=invalid,mWcdma=invalid,mLte=Rsrp:-88dBm}}
12-23 12:38:19.622  2910  2950 I TelephonyRegistry: notifyDataConnectionStateChanged: state=2 connected=true
12-23 12:38:32.104  2910  2950 W RILJ: Unsolicited response received on slot 0: [UNSOL_SIGNAL_STRENGTH]
12-23 12:38:41.519  2910  2950 D RILJ: [0413]> DATA_REGISTRATION_STATE [SUB0]
`;

export function loadSampleEntries(): LogEntry[] {
  return parseLogcatText(SAMPLE_LOGCAT_RAW, { inferBuffer: false }).entries;
}
