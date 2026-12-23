# Final correction and production release audit

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04. This report describes the current repository and executed local checks. It does not claim that a Play upload is ready.

## Current inventory

| Item | Count or state | Evidence |
|---|---:|---|
| Registered API operations | 93 | `server/src/openapi.ts` |
| Admin API operations | 43 | Registered `/api/v1/admin/` operations |
| Shared admin contract operations | 43 | Contract checker |
| Mongoose model registrations | 41 | `server/src/database/models/` |
| Declared model indexes | 45 | `.index(...)` declarations in model sources |
| Backend explorer Markdown files | 104 | 96 existing plus 8 release documents added in this audit |

The 650-row traceability matrix remains an archive. Repeated generic source/test citations have not been replaced by an independently verified row-by-row classification, so its category totals must not be used as current completion metrics.

## Corrections completed in this pass

- Fixed the player-facing KenoraTech portfolio link in `src/components/SubScreens.tsx` to the verified `https://www.kenoratech.com/` domain.
- Added explicit Android debug, release APK, and release bundle build modes. Debug mode forces Google sample ad units; release modes force configured production ad units even when the local `.env` selects test ads.
- Added an Android release signing guard. Release APK/AAB tasks stop before artifact generation unless all four upload-signing settings exist and the configured keystore file exists. The guard does not generate a key or print secret values.
- Added unit coverage for the Android build-mode selection.
- Located the ignored project-local Android SDK cache, configured ignored `android/local.properties`, and synchronized the current web assets and Capacitor plugins.
- Added eight focused Play release, signing, artifact, data-safety, review-access, Android build and owner-configuration documents.

## Verification executed

| Check | Result |
|---|---|
| `npm.cmd run lint` | PASS, TypeScript no-emit. |
| `npm.cmd test` | PASS: 15 client/script tests and 19 server tests; 34 distinct passes, 0 failed. One database integration test skipped. |
| `npm.cmd run test:security` | PASS: 2 tests, already included in the 19 server tests above. |
| `npm.cmd run contract:test` | PASS: 43 operations, 7 artifacts; SHA-256 `06fea334945c72d6ba2faca76681eaa65aefa10c8ac78c945cb4d4e1577771ed`. |
| `npm.cmd run build:client` | PASS: Vite transformed 1,754 modules. Main JS is 563.13 kB minified and triggers the existing 500 kB advisory. |
| `npm.cmd run build:server` | PASS in the prior release audit using the standard ignored output under elevated workspace access. |
| `npm.cmd run android:sync` | PASS: current web assets copied; 3 Capacitor plugins synchronized. |
| `npm.cmd run android:debug` | Web build and sync pass; Gradle reaches `:capacitor-android:compileDebugJavaWithJavac` and stops because JDK 17 cannot compile source release 21. |
| `npm.cmd run android:bundle` | Production build and sync pass; signing guard refuses release bundle without configured existing upload key. No artifact generated. |
| Android manifest inspection | PASS for package `com.arrows.puzzle`, target API 36, min API 24, and exported component permission review. |
| Native debug compile | BLOCKED: only JDK 17 is installed, while the Android modules request Java source release 21. |
| Release signing guard | PASS: missing signing configuration rejected release bundle creation before an unsigned artifact could be produced. |
| ADB device discovery | PASS: ADB started; no devices or emulators were attached. |

Backend tests required a temporary, test-only workaround for Node 26's sandbox `uv_os_get_passwd` `ENOMEM` error. The preload was removed after the tests; it changes no repository runtime code. The detailed execution record is in [TEST_EXECUTION_REPORT](./TEST_EXECUTION_REPORT.md).

## Release blockers and limits

- No current debug APK or release AAB was produced. The APK already under `android/app/build/outputs/apk/debug/app-debug.apk` predates the audited source and is not a release artifact.
- Install/use JDK 21, rebuild, and verify on a device or emulator. ADB found no attached target.
- No existing upload keystore or signing environment was found in the repository. The owner must identify the Play Console upload identity and configure it privately; no key was generated.
- No MongoDB integration URI was configured. Database transactions, multi-instance concurrency and migration/index effects remain unverified.
- Resend OTP, Play purchase/RTDN/refund and AdMob SSV provider calls were not performed. No production DB, provider, deployment or Play Console state was touched.
- The privacy policy URL is empty in local frontend configuration, and no external account deletion URL is configured. Both must be hosted and entered before production review.
- The app declares min API 24, while current Capacitor Android support documentation states API 26+. Reconcile the supported-device decision with the installed Capacitor release and verify it before release.
- Static dependency inspection found 16 KB alignment in packaged native dependency ELF segments; final AAB page-size packaging validation remains impossible until an AAB is built.
- API payload schemas remain generic for some operations; service/repository separation and durable background processing are incomplete. The external KenoraTech admin portal remains outside this repository and was not inspected or changed.

## Release verdict

**BLOCKED — CRITICAL VERIFICATION OR BUILD REQUIREMENTS.** See [FINAL_RELEASE_REPORT](./FINAL_RELEASE_REPORT.md) and [OWNER_CONFIGURATION_CHECKLIST](./OWNER_CONFIGURATION_CHECKLIST.md) for the ordered closure steps.
