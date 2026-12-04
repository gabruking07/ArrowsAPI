# Final production readiness

**Status: NOT PRODUCTION READY — verification blockers remain.** Snapshot date: 2026-12-04.

| Area | Source state | Required verification before release |
|---|---|---|
| Progression and gameplay rewards | Server `VerifiedProgress`, generated puzzle identity and batch completion validation are implemented. | Database-backed transaction, replay, partial-batch and progression attack tests. |
| Wallet | Ledger idempotency, debt handling and wallet revision fencing are implemented. | Replica-set concurrency tests, wallet reconciliation run and migration review. |
| Authentication | Resend OTP and browser session-cookie source flows are implemented; native credentials use the secure-storage plugin. | Live OTP delivery, expiry/revocation and native device tests. |
| Admin authentication | HMAC canonical request, nonce replay defense and explicit credential permission lists are implemented. | Rotate deployment keys; validate the external portal against contract v1.1.0. |
| Billing and refunds | Provider verification and durable purchase work are present. | Google API service account, RTDN/Pub/Sub, licensed purchase, restore and refund lifecycle on staging. |
| AdMob | Signed SSV and pending reward reconciliation are present. | Configure ad unit/SSV URL and verify callback/credit on a test device. |
| Achievements and giveaways | Server claim rules and player viewing/claim UI are implemented. | Mongo transaction tests, lifecycle worker multi-instance test and client/device checks. |
| Analytics and privacy | Consent and event schemas are enforced by the API; account deletion is reachable from Profile. | Consent, deletion retention and legal policy review in the deployed environment. |
| Contracts | Admin contract v1.1.0 contains 43 operations and passes `contract:test`. | External portal adopts the bundle and verifies payload/error compatibility. |
| Web build | Vite bundle built successfully to `.codex-verify-client`; main chunk is 563.15 kB. | Resolve ignored `dist` output permission issue and review chunk warning. |
| Backend build | TypeScript emit succeeded to `.codex-verify-server`. | Default ignored `server/dist` output returned `EPERM`; resolve the workspace output permission before using the default build command. |
| Android | SDK not installed at configured paths; no APK generated. | Install SDK/build tools, run Capacitor sync, `assembleDebug`, and test installation. |

No production database migration, deployment, purchase, refund or live advertisement was executed. See [EXTERNAL_PROVIDER_SETUP](./EXTERNAL_PROVIDER_SETUP.md) and [BUILD_VERIFICATION_REPORT](./BUILD_VERIFICATION_REPORT.md).
