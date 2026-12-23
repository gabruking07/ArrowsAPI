# Release artifact report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04.

## Artifacts from this audit

| Artifact | Result | Notes |
|---|---|---|
| Web production bundle | Built | Vite 8.4, 1,754 modules; main JS 563.13 kB. Output is ignored `dist/`. |
| Capacitor Android assets | Synchronized | Current web assets copied; 3 native plugins discovered. |
| Debug APK | Not produced | End-to-end command reached Gradle; available JDK 17 fails with `invalid source release: 21`. |
| Release APK | Not produced | JDK 21 missing; upload signing config and existing keystore unavailable in this workspace. |
| Release AAB | Not produced | End-to-end command completed production Vite build and Capacitor sync; signing guard correctly refused unsigned bundle. |

The existing path `android/app/build/outputs/apk/debug/app-debug.apk` contains a pre-existing APK dated before the source changes in this audit. It is stale and must not be used to represent or distribute the current code.

## Verification limitations

- No current APK/AAB signature, version metadata or Play bundle validation could be inspected.
- No device or emulator was attached; ADB started successfully and returned an empty device list.
- Cached native dependency ELF load segments were statically inspected at 16,384-byte alignment. That does not establish that the final APK/AAB packaging meets Play's 16 KB requirement.
- No Play Console upload, internal test track, pre-launch report or production release was performed.

Build commands and prerequisites: [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md). Signing constraints: [RELEASE_SIGNING_GUIDE](./RELEASE_SIGNING_GUIDE.md).
