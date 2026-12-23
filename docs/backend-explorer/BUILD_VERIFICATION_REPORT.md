# Build verification report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04.

| Check | Result | Evidence |
|---|---|---|
| Root TypeScript check | PASS | `npm.cmd run lint` |
| Frontend production build | PASS with advisory | `npm.cmd run build:client`; Vite 8.4 transformed 1,754 modules; main JS 563.13 kB minified / 156.93 kB gzip. |
| Backend TypeScript emit | PASS | `npm.cmd run build:server` previously emitted successfully under elevated workspace access. |
| Admin contract | PASS | 43 operations, 7 artifacts. |
| Capacitor sync | PASS | `npm.cmd run android:sync`; web assets copied and 3 plugins updated. |
| Android SDK | FOUND | Ignored Gradle cache contains API 36, build-tools 35/36, platform tools and licenses; ignored `android/local.properties` points to it. |
| Android debug Gradle build | BLOCKED | Available JDK 17; project config requests Java source release 21 (`invalid source release: 21`). |
| End-to-end `android:debug` | BLOCKED at native compile | Vite build and Capacitor sync completed, then Gradle failed at Java source release 21. |
| End-to-end `android:bundle` | Safely blocked | Production build and Capacitor sync completed; Gradle signing guard rejected the release bundle before artifact generation because no upload key was configured. |
| Release signing guard | PASS | Release task graph is rejected when signing variables or the keystore file are missing. |
| Current APK/AAB | NONE | No fresh APK or AAB was created. Existing debug APK is stale. |
| Device discovery | NO TARGET | ADB daemon starts and lists no connected device/emulator. |

The prior EPERM issue affected ignored output directories owned by another local account. Those verified generated directories were removed, and the current standard `dist/` client build succeeds. The main JS chunk remains above Vite's 500 kB advisory threshold. See [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md) and [RELEASE_ARTIFACT_REPORT](./RELEASE_ARTIFACT_REPORT.md).
