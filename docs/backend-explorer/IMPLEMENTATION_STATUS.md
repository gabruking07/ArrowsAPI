# Implementation status

Statuses refer to the connected source path and its test evidence. A schema or route alone is not considered a complete feature.

| Area | Status | Source evidence | Remaining gap |
|---|---|---|---|
| Feature-based backend modules | PARTIALLY IMPLEMENTED | server/src/app.ts:13; server/src/modules/ | Inline route handlers; no consistent controller/repository layers. |
| Wallet and transaction ledger | IMPLEMENTED BUT NOT FULLY TESTED | server/src/modules/economy/wallet-ledger.ts:21 | Atomic implementation present; DB transaction/concurrency integration tests absent. |
| Offline progress and completion sync | PARTIALLY IMPLEMENTED | src/game/cloud.ts:308,501; server/src/modules/players/routes.ts:388 | Persistent per-player queues, but retry lacks jitter and progress remains client-reported. |
| Verified gameplay reward | PARTIALLY IMPLEMENTED | server/src/modules/gameplay/routes.ts:116; verification.ts:4 | No batch endpoint; progression can be inflated by snapshot upload; stars always start at one. |
| AdMob SSV | IMPLEMENTED BUT NOT FULLY TESTED | server/src/modules/rewards/admob-ssv.ts:41,63,97 | Signature tests pass; live callback and transaction path untested; no pending-session reconciliation worker. |
| Email OTP and sessions | IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED | server/src/modules/players/routes.ts:34,123; middleware/player.ts:20 | Requires Resend sender/API configuration in deployment; lifecycle integration tests absent. |
| Google Play purchase/refund/RTDN | IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED | modules/billing/routes.ts:14; rtdn.ts:27; play-refunds.ts:19 | Requires Play credentials, package/products and authenticated Pub/Sub configuration; no DB integration run. |
| Remove Ads | PARTIALLY IMPLEMENTED | src/App.tsx:1013; src/game/purchases.ts:395 | Verified entitlement used, but async restore can race app-open ad attempt; web cache is mutable. |
| Public configuration | IMPLEMENTED BUT NOT FULLY TESTED | modules/configuration/routes.ts:7,42,71 | Projection/version/rollback exist; publication tests not run. |
| Daily login rewards | IMPLEMENTED BUT NOT FULLY TESTED | modules/players/daily-rewards.ts:4; players/routes.ts:426 | UTC, transaction and duplicate handling present; DB test skipped. |
| Legacy coin/inventory review | IMPLEMENTED BUT NOT FULLY TESTED | players/routes.ts:336; routes/admin.ts:133,175 | Review and final-decision protection exist; end-to-end admin test skipped. |
| Achievements | PARTIALLY IMPLEMENTED | modules/achievement-service.ts:7; achievement-routes.ts:26 | Auto unlock/coin grant exists; no claim endpoint or frontend integration found. |
| Giveaways | PARTIALLY IMPLEMENTED | modules/giveaway-routes.ts:19 | Admin draw and claim work in code; no client integration or background close/draw worker. |
| Analytics | PARTIALLY IMPLEMENTED | modules/analytics-routes.ts:8 | Bounded batches and TTL exist; event type is not allowlisted; no client consent flow found. |
| Coin packages | PARTIALLY IMPLEMENTED | modules/billing/catalog.ts:4; economy/routes.ts:91 | Product coin count/enabled/display order editable; no package price metadata or admin UI verification. |
| Mongo transactions/indexes | IMPLEMENTED BUT NOT FULLY TESTED | server/src/database/models/*.ts; scripts/check-indexes.ts:1 | Declarations inspected; no live index audit or transaction-capable DB test. |
| Database migrations | PARTIALLY IMPLEMENTED | server/src/scripts/migrate-wallet-debt.ts:1 | One guarded debt migration only; no general migration framework. |
| API route registration | IMPLEMENTED AND VERIFIED | server/src/openapi.ts:2; api-route-drift.test.ts:21 | All 83 method/path operations match manifest; schemas remain sparse. |
| HMAC admin API | IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED | middleware/admin-service.ts:38 | Legacy secret bypasses explicit scope list; external panel must add newer operations. |
| Jobs/startup/observability | PARTIALLY IMPLEMENTED | server/src/server.ts:11; modules/billing/jobs.ts:79; routes/admin.ts:49 | Only billing workers; DB readiness does not verify indexes; limited operational metrics. |
| Android app | BLOCKED | capacitor.config.ts:4; android/app/build.gradle:4-8 | Android SDK path is absent; no current APK build. |
| Automated tests | PARTIALLY IMPLEMENTED | test files listed in TEST_EXECUTION_REPORT.md | Existing unit tests pass; broad required workflows and Mongo integration are not covered. |
| Current documentation audit | IMPLEMENTED AND VERIFIED | docs/backend-explorer/README.md | All current explorer docs regenerated from source. |

This table intentionally avoids an unsupported completion percentage.

~~~mermaid
flowchart LR
Implemented[Implemented source path] --> Tests[Available unit evidence]
Tests -->|missing DB or provider check| Partial[Partial / not fully tested]
Implemented -->|deployment keys absent| External[External configuration required]
Environment[Missing local Android SDK] --> Blocked[Build blocked]
~~~
