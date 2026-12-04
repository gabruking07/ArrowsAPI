# Test execution report

Snapshot: 2026-12-04. Server test startup on this Node 26 Windows host required a temporary test-only preload for os.userInfo(); the shim was removed after execution and is not application code.

| Command/check | Discovered | Passed | Failed | Skipped | Result |
|---|---:|---:|---:|---:|---|
| node --test tests/game-performance.test.mjs tests/storage.test.mjs tests/sync-retry.test.mjs | 11 | 11 | 0 | 0 | PASS |
| npm.cmd run test:unit (cwd server; temporary Node preload) | 19 | 19 | 0 | 0 | PASS |
| npm.cmd run test:security (cwd server; temporary Node preload) | 2 | 2 | 0 | 0 | PASS; included in server unit count |
| npm.cmd run test:integration (cwd server; temporary Node preload) | 1 | 0 | 0 | 1 | SKIPPED because ARROWS_TEST_MONGODB_URI is unset |
| npm.cmd run lint | TypeScript | — | — | — | PASS |
| tsc --noEmit (cwd server) | TypeScript | — | — | — | PASS |
| npm.cmd run contract:test | 43 operations / 7 artifacts | — | — | — | PASS |

There are 30 distinct unit test definitions across the root and server suites. The two security definitions are run again by the standalone security command, so 32 test-pass invocations and one skipped integration test were recorded. An initial root wrapper invocation failed because a relative Node preload path resolved from the nested server directory; the root and server suites were then run separately with a stable test-only preload path.

No isolated transaction-capable MongoDB URI was configured. No DB integration test was replaced with a mock and reported as equivalent.

Coverage still needed includes OTP expiry/concurrent consumption, revoked and cross-account session access, DB wallet concurrency and rollback, progression transaction attacks, AdMob credit transaction/replay, Play refund/RTDN ordering, giveaway multi-worker draws, configuration and deletion lifecycle, and broad request/security cases.

~~~mermaid
flowchart LR
Root[Root tests: 11 pass] --> Unit[30 distinct unit definitions pass]
Server[Server tests: 19 pass] --> Unit
Security[Security suite: 2 repeated passes] --> Unit
Mongo[Integration: 1 skipped] --> Gap[DB transaction guarantees unverified]
Contract[43 operation contract check passes] --> Unit
~~~
