# Final verification checklist

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04. Source checks do not prove live provider, database, device or Play Console behavior.

## Passed in this audit

- [x] `npm.cmd run lint` TypeScript no-emit check.
- [x] `npm.cmd test`: 15 client/script tests and 19 server tests passed; one DB integration test skipped.
- [x] `npm.cmd run test:security`: 2 passed (included in the 19 server tests).
- [x] `npm.cmd run contract:test`: 43 operations, 7 artifacts, manifest hash recorded in [FINAL_RELEASE_REPORT](./FINAL_RELEASE_REPORT.md).
- [x] Vite production build to the normal `dist/` output; 1,754 modules transformed.
- [x] `npm.cmd run android:sync`: current web assets and 3 Capacitor plugins synchronized.
- [x] Android build-mode unit tests: debug selects sample ads; release APK/AAB modes select production ad configuration.
- [x] Android manifest: `com.arrows.puzzle`, min API 24, target API 36; exported framework components use system permissions.
- [x] Release signing guard rejects unsigned release artifact requests.
- [x] ADB started and returned an empty device list.
- [x] Full `android:debug` and `android:bundle` orchestration reaches the expected blockers after Vite/Capacitor sync; no shell interpolation warning remains in the wrapper launcher.

## Still blocked or unverified

- [ ] JDK 21 native build: only JDK 17 is installed; Gradle debug compilation fails with `invalid source release: 21`.
- [ ] Current APK/AAB: no fresh APK or AAB exists. The pre-existing APK is stale and excluded.
- [ ] Device/emulator run: no target was attached.
- [ ] Upload signing: no in-repository keystore or configured upload key was found; Play Console signing identity is owner-controlled and unknown here.
- [ ] MongoDB integration and transaction/concurrency coverage: the one configured integration test was skipped because `ARROWS_TEST_MONGODB_URI` is absent.
- [ ] Live Resend OTP, Google Play purchase/restore/RTDN/refund and AdMob SSV checks.
- [ ] Hosted privacy policy and external account-deletion page; Play Data safety and account-review forms.
- [ ] Final AAB 16 KB page-size validation.
- [ ] Full current row-by-row reclassification of the 650-item requirements matrix; external portal compatibility.

Backend tests needed a temporary test-only `os.userInfo` fallback for a sandbox Node 26 `ENOMEM` user lookup; the temporary file was removed. No production DB, provider, deployment or Play Console action occurred.
