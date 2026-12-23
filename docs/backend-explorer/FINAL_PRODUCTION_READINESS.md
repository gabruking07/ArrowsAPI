# Final production readiness

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Status: BLOCKED — CRITICAL VERIFICATION OR BUILD REQUIREMENTS.** Snapshot: 2026-12-04.

| Area | Current evidence | Required before release |
|---|---|---|
| Gameplay and progression | Verified progression gate and deterministic puzzle verifier; unit tests pass. | MongoDB transaction, replay, concurrency and partial-batch tests. |
| Wallet and sync | Ledger idempotency, refund debt handling and revision fencing; unit tests pass. | Replica-set contention tests, reconciliation and reviewed migration/index plan. |
| Authentication | Email session and native secure credential source paths exist. | Live email delivery/expiry checks and native sign-in/logout/account-link device run. |
| Admin authentication | Scoped credentials, HMAC signing, nonce replay protection and 43-operation contract. | Rotate staging secrets; external portal compatibility is not checked or changed here. |
| Billing and refunds | Server purchase verification, durable retries and refund handling; Billing Library 9.1.0 is present in the native purchase dependency. | Test purchase, restore, RTDN, refund/void reconciliation against Play test products and staging credentials. |
| AdMob | Test/live ad selection, consent flow and signed SSV source paths exist. | Verify live IDs, privacy messaging, test-device behavior and SSV credit on a device. |
| Account deletion and privacy | In-app deletion action exists; backend deletion flow exists. | Host privacy policy and external deletion page; complete Play Data safety answers and verify retention. |
| Google Play Android policy | Compiled target is API 36; Android manifest has billing and Ad ID permissions. | Complete Data safety, advertising ID and content declarations; verify target, final bundle and policy forms in Console. |
| Native Android | SDK platform 36 and build tools are cached; `android:sync` passed. Debug Gradle compile stops at `invalid source release: 21` with installed JDK 17. | Install JDK 21, build debug APK, install and exercise on a device; resolve min-API support discrepancy. |
| Signing and artifact | Release guard rejects absent upload-signing configuration. No current APK/AAB exists. | Owner supplies the existing upload key securely, confirms Play App Signing identity, updates version code and builds a signed AAB. |
| 16 KB pages | Native dependency ELF load segments inspected at 16,384-byte alignment. | Validate final signed AAB with Android bundle tooling and a 16 KB environment. |
| API contract and docs | 93 API operations; 43 admin contract operations pass checker. | Complete row-by-row requirements reclassification and refine generic API schemas; coordinate external portal independently. |
| Database/provider operations | Integration test skipped; no live provider calls. | Run dedicated transaction-capable test DB and staging provider lifecycle checks. |

The build output no longer has the previous `dist` write issue: the current Vite build passed to `dist/`. The main JavaScript chunk remains above the Vite 500 kB advisory threshold. ADB started successfully but found no connected device or emulator. See [FINAL_RELEASE_REPORT](./FINAL_RELEASE_REPORT.md), [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md), and [OWNER_CONFIGURATION_CHECKLIST](./OWNER_CONFIGURATION_CHECKLIST.md).

No production migration, external deployment, Play Console change, live purchase, refund or live advertisement was executed.
