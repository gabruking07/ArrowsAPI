# Test execution report

All commands below were actually run in this audit. A temporary Node os.userInfo shim was used for Node 26/Windows tsx startup and removed after each run; it did not modify repository source.

| Command/check | Cases | Passed | Failed | Skipped | Result |
|---|---:|---:|---:|---:|---|
| npm run test:unit | 28 | 28 | 0 | 0 | PASS: 9 root tests + 19 server tests. |
| npm run test:security | 2 | 2 | 0 | 0 | PASS; these test definitions also run within server unit suite. |
| npm run test:integration | 1 | 0 | 0 | 1 | SKIPPED because ARROWS_TEST_MONGODB_URI was unset. |
| npm run lint | TypeScript noEmit | — | — | — | PASS. |
| npm run build:server | TypeScript emit | — | — | — | PASS after sandbox write permission retry. |
| npm run contract:test | 21 operations / 7 artifacts | — | — | — | PASS. |
| Android assembleDebug | Not run | — | — | — | BLOCKED: Android SDK configured path does not exist. |

Counts across command invocations: 30 passed test cases, 0 failed, 1 skipped. There are 29 unique test definitions across root and server test files; two security definitions were run twice. Mongo integration would create/drop a uniquely named arrows_test_* database but was not started without a dedicated test URI.

Coverage gaps: OTP lifecycle/concurrent verify; cross-account access; wallet DB concurrency; offline queue restart/account switch; completion reward transaction; ad session credit/replay transaction; Play purchase/RTDN/refund end-to-end; achievement/giveaway/analytics/config admin workflows; account deletion; broad API security cases.

~~~mermaid
flowchart LR
Unit[Root + server unit: 28 pass] --> Summary[30 pass invocations]
Security[Security script: 2 pass, repeated] --> Summary
Mongo[Integration: 1 skipped, no isolated URI] --> Gaps[DB workflows unverified]
Build[Frontend/server builds pass] --> Summary
Android[SDK missing] --> Blocked[Android build not run]
~~~
