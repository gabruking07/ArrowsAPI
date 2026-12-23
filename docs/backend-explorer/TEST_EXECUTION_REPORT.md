# Test execution report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04. Server test startup on this Node 26 Windows host required a temporary test-only preload for os.userInfo(); the shim was removed after execution and is not application code.

| Command/check | Discovered | Passed | Failed | Skipped | Result |
|---|---:|---:|---:|---:|---|
| npm.cmd test (root/script tests, including Android build modes) | 14 | 14 | 0 | 0 | PASS |
| npm.cmd test (server unit suite; temporary Node preload) | 19 | 19 | 0 | 0 | PASS |
| npm.cmd run test:security (cwd server; temporary Node preload) | 2 | 2 | 0 | 0 | PASS; included in server unit count |
| npm.cmd run test:integration (cwd server; temporary Node preload) | 1 | 0 | 0 | 1 | SKIPPED because ARROWS_TEST_MONGODB_URI is unset |
| npm.cmd run lint | TypeScript | — | — | — | PASS |
| tsc --noEmit (cwd server) | TypeScript | — | — | — | PASS |
| npm.cmd run contract:test | 43 operations / 7 artifacts | — | — | — | PASS |

There are 34 distinct passing unit test definitions across root and server suites. The standalone security command reruns two of those definitions, for 36 total pass invocations and one skipped integration test. The Android mode tests verify test-ad selection for debug and production selection for release APK/AAB modes, plus Windows wrapper invocation without shell interpolation.

The first shim attempt matched an incorrect Node error shape and failed before server tests started. The successful rerun used a temporary `os.userInfo()` fallback only for the sandbox `ERR_SYSTEM_ERROR` whose `info.code` is `ENOMEM` and syscall is `uv_os_get_passwd`. The shim was removed after the commands completed.

No isolated transaction-capable MongoDB URI was configured. No DB integration test was replaced with a mock and reported as equivalent.

Coverage still needed includes OTP expiry/concurrent consumption, revoked and cross-account session access, DB wallet concurrency and rollback, progression transaction attacks, AdMob credit transaction/replay, Play refund/RTDN ordering, giveaway multi-worker draws, configuration and deletion lifecycle, and broad request/security cases.

~~~mermaid
flowchart LR
Root[Root and Android mode tests: 15 pass] --> Unit[34 distinct unit definitions pass]
Server[Server tests: 19 pass] --> Unit
Security[Security suite: 2 repeated passes] --> Unit
Mongo[Integration: 1 skipped] --> Gap[DB transaction guarantees unverified]
Contract[43 operation contract check passes] --> Unit
~~~
