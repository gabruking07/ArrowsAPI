# Arrows final release audit

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04.

## Verdict

**BLOCKED — CRITICAL VERIFICATION OR BUILD REQUIREMENTS**

The repository passes its requested local TypeScript, unit, contract and web-build checks. Android synchronization also passes. No current APK or AAB was produced: the installed JDK is 17 while the project compiles Android Java sources with release 21. The release task also correctly blocks signing when no existing upload key is configured. Database-backed integration, live providers, device testing and Play Console declarations remain unverified.

## What changed in this audit

- Corrected the player-facing portfolio URL in `src/components/SubScreens.tsx` to `https://www.kenoratech.com/`.
- Added `scripts/android-build.mjs` and npm commands for debug APK, release APK and release AAB builds. Debug mode forces Google sample test ads; both release modes force configured live ad units.
- Added an Android Gradle release-signing guard that requires an existing keystore and the four documented upload-signing environment variables. It does not create a key.
- Added three tests covering build-mode selection and rejection of unknown build modes.
- Configured the ignored local SDK path, then built and synchronized current web assets and Capacitor plugins.
- Added the release guides/checklists listed in the backend explorer index.

## Executed checks

| Check | Result |
|---|---|
| `npm.cmd run lint` | PASS |
| `npm.cmd test` | PASS: 15 client/script + 19 server tests; one MongoDB integration test skipped |
| `npm.cmd run test:security` | PASS: 2 tests, overlapping the server test count |
| `npm.cmd run contract:test` | PASS: 43 operations / 7 artifacts; SHA-256 `06fea334945c72d6ba2faca76681eaa65aefa10c8ac78c945cb4d4e1577771ed` |
| `npm.cmd run build:client` | PASS: 1,754 modules; 563.13 kB main JS chunk triggers the existing 500 kB advisory |
| `npm.cmd run android:sync` | PASS: 3 Capacitor plugins |
| `npm.cmd run android:debug` | Vite and Capacitor sync pass; native compile blocks at JDK 17 vs. Java 21 |
| `npm.cmd run android:bundle` | Production build and sync pass; missing upload key guard prevents unsigned artifact output |
| Windows Gradle launcher | PASS: `cmd.exe` invocation runs without Node's shell interpolation warning |
| ADB | PASS: daemon starts, no target attached |

Backend tests used a temporary environment-only workaround for Node 26 `os.userInfo()` returning `uv_os_get_passwd ENOMEM` in this sandbox. The temporary preload was deleted after the run. No production server, database, purchase, refund, deployment or Play Console was contacted.

## Artifact status

- No fresh debug APK exists.
- No signed release APK or AAB exists.
- A pre-existing `android/app/build/outputs/apk/debug/app-debug.apk` predates this audited source state; do not distribute it as this release build.
- Native dependency ELF segments passed static 16 KB alignment inspection, but final AAB packaging has not been validated.

## Release blockers

1. Install/use JDK 21, rebuild, and test on an Android device or emulator.
2. Have the owner identify the existing Play upload signing identity and configure it securely outside source control. Do not generate a replacement key before checking Play Console.
3. Update `versionCode`/`versionName` after checking the current Play Console version history.
4. Resolve the project's min API 24 setting against current Capacitor Android support documentation, which states API 26+.
5. Run DB transaction/concurrency tests on a dedicated replica-set test database; the current test was skipped without `ARROWS_TEST_MONGODB_URI`.
6. Verify email, Play purchase/restore/RTDN/refund and AdMob SSV flows with staging credentials and test products.
7. Host the privacy policy and external account-deletion page, complete Data safety and app-review-access forms, and confirm ads, audience, content rating, financial features and giveaway disclosures in Play Console.
8. Inspect and validate the final signed AAB for 16 KB page-size support.
9. Reconcile all 650 traceability rows; existing aggregate status totals remain historical and unreliable.

The Play Console preparation steps and official policy links are in [GOOGLE_PLAY_RELEASE_CHECKLIST](./GOOGLE_PLAY_RELEASE_CHECKLIST.md), with owner actions in [OWNER_CONFIGURATION_CHECKLIST](./OWNER_CONFIGURATION_CHECKLIST.md).
