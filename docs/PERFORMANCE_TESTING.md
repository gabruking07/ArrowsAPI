# Performance Testing

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](render-free-deployment.md) and [Firestore cutover](firestore-migration.md).

## Automated checks run

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm test` | Passed: 7 gameplay/animation/worker regression tests, including eased-motion and bounded-recoil checks. |
| `npm run build` | Passed. Main chunk is 533.10 kB (148.53 kB gzip); Vite still warns above 500 kB. Deferred feature chunk is 38.80 kB (8.61 kB gzip), CSS is 102.54 kB (14.45 kB gzip), and the puzzle worker is 9.08 kB. |
| `npm test` in `server/` | Passed: 7 tests; 1 MongoDB integration test skipped because no integration database is configured. The equal-timestamp progress merge regression passes. |
| Capacitor Android sync | Passed for the Phase 3 build; copied current web assets and synchronized three Capacitor plugins. The environment's `os.userInfo()` call returned `ENOMEM`, so the CLI was rerun with a temporary local shim; the shim was removed after sync. |
| Android `:app:assembleDebug :app:assembleRelease` | Not completed. JDK 21 is available, but the Gradle 8.14.3 wrapper is not cached in the writable environment and its download is blocked by network policy. The configured Android SDK path does not exist and `adb` is unavailable. No release signing configuration is defined in `android/app/build.gradle`; no credentials were created or changed. |
| Physical-device profiling/stress tests | Not run: there is no SDK, emulator, device, or `adb` available here. Use the `?perf=1` development diagnostics and the matrix below on devices. |

The production JavaScript bundle was checked for the diagnostics logger, long-task observer, and profiling metric names; those instrumentation markers are absent.

## Android setup to unblock builds

Install Android Studio 2025.2.1 or later and SDK Platform/Build Tools 36 using SDK Manager. Capacitor 8's setup guide requires Android Studio and an Android SDK; its current Android support page says API 26+, while this project still sets `minSdkVersion = 24`. Confirm the desired Android 7 support before raising that value. [Capacitor 8 setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [Capacitor Android support](https://capacitorjs.com/docs/android)

After installation, set the environment for the current PowerShell session (adjust the path if Android Studio uses a custom SDK location):

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:Path"
$env:JAVA_HOME = 'C:\Users\<user>\.jdks\jbr-21.0.11'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
npm run android:sync
Push-Location android
.\gradlew.bat :app:assembleDebug :app:assembleRelease
Pop-Location
```

If Gradle cannot locate the SDK, add an untracked `android/local.properties` containing `sdk.dir=C:\\Users\\<user>\\AppData\\Local\\Android\\Sdk`. Do not commit machine paths. Use an existing release keystore only after confirming its configuration; do not generate replacement signing credentials.

## Device test matrix

Run on low-, mid-, and high-range Android devices, including a 60 Hz device and a device supporting a higher refresh rate. Capture a baseline and optimized trace with the same build mode and test sequence.

1. Start levels 1, 2, 5, and 10 directly from the level list; record tap-to-board time and main-thread frame stalls.
2. Advance through normal progression and daily challenges; verify worker results match deterministic seed output and no stale load replaces a later selection.
3. Rapidly tap free and blocked arrows, then exercise hint, restart, zoom, and level completion while flights, recoil, trails, and particles overlap. The current gameplay UI has no undo action; editor undo is separate.
4. Play for 30–60 minutes with repeated level transitions. Record frame-time percentiles, dropped frames, CPU/GPU use, heap/native memory, battery drain, and device temperature.
5. Repeat with slow/offline networking, background/foreground transitions, ads, rewarded ads, and purchases. Confirm gameplay remains local and rewards remain exactly once.
6. Test low-memory conditions, multiple screen sizes, and supported refresh rates. Confirm progress survives process death and resume.

Run `npm run dev` and open the app with `?perf=1`; diagnostics print ten-second console samples only in development. The dropped-frame count uses the selected frame cap as its target interval, while average FPS is the observed requestAnimationFrame cadence. Confirm actual panel refresh separately on the device. Use Android Studio CPU and Memory Profilers plus Perfetto frame timelines. Capture touch-to-frame latency with a consistent input method. Record device model, Android version, refresh rate, build variant, level, test duration, and profiler overhead with every result. Never infer FPS or battery improvement from source changes or JavaScript microbenchmarks alone.
