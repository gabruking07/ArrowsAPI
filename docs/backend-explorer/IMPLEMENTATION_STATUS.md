# Implementation status

Snapshot: 2026-12-04.

| Area | Status | Evidence and limit |
|---|---|---|
| Game client | Implemented; browser bundle verified | React/TypeScript lint and alternate Vite build pass. Main JS chunk is 563.15 kB and warns. |
| Backend API | Implemented in modular-monolith feature routers | 93 OpenAPI operations; TypeScript check and alternate emit build pass. Some route/controller/service/repository responsibilities remain mixed. |
| Gameplay verification | Implemented; DB transaction behavior unverified | server/src/modules/gameplay/routes.ts and verification.ts use VerifiedProgress and completion evidence. Unit verifier tests pass; Mongo integration skipped. |
| Wallet | Implemented; concurrency not verified | wallet-ledger.ts idempotency/revision logic; wallet unit tests pass, DB concurrency suite not run. |
| Authentication | Implemented; provider/device checks pending | OTP/session source paths and browser cookie flow; no live Resend or Android test. |
| Admin API/contract | Implemented in Arrows source; portal integration pending | 43 admin routes and 43 contract operations, version 1.1.0. External portal untouched. |
| Achievements/giveaways/analytics | Client and server source integrated | UI and API paths exist; transaction/provider/device behavior not end-to-end verified. |
| Migration | Dry-run and test-only apply guard implemented | server/src/scripts/migrate-backend-v2.ts; not executed against any database. |
| Web/server build | Current client build passes; backend emit passed in prior audit | Historical ignored-output EPERM was resolved for the current client build; Android native build still needs JDK 21. |
| Android APK | BLOCKED | SDK path does not exist; no APK artifact was generated. |
| Production release | NOT READY | Mongo integration, providers, Android and external portal checks remain. |

Historical status totals in the 650-row traceability matrix should not be treated as a current measured distribution. That matrix contains generic repeated evidence and requires row-by-row reconciliation.
