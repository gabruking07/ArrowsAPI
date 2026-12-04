# Post-implementation audit

## Scope and method

This is an independent source audit of the current frontend, Capacitor Android wrapper, shared game logic, Express/Mongoose backend, MongoDB model/index declarations, API contract, and game-facing integrations. The prior 26-section prompt was present as an attachment and is used by the complete traceability matrix.

No application, backend, Android, external-admin, or database records were changed. Only Markdown under docs/backend-explorer is updated. Database-backed integration was not run because ARROWS_TEST_MONGODB_URI was unset; no production DB was contacted.

## Verified counts

- Master-prompt bullet requirements traced: 650. See REQUIREMENTS_TRACEABILITY_MATRIX.md for each line and status.
- Registered API method/path operations and OpenAPI manifest entries: 83; static route-drift test passed.
- Mongoose model declarations: 37.
- Existing backend-explorer Markdown files updated: 74; new requested files: 19; final total: 93.
- Test-case invocations across requested scripts: 30 passed, 0 failed, 1 skipped. Details in TEST_EXECUTION_REPORT.md.

## Findings

| Severity | Finding | Evidence |
|---|---|---|
| High | Client-reported progress can raise unlockedLevel; gameplay eligibility then checks only that level against the stored number. Valid solution evidence is checked, but progression unlock is not anchored to prior verified completion. | server/src/modules/players/routes.ts:319,388; progress.ts:20; gameplay/routes.ts:123 |
| High | The legacy ADMIN_SERVICE_SECRET path accepts the expected permission without checking an explicit per-key permission allowlist. Scoped ADMIN_SERVICE_KEYS do check scopes. | server/src/middleware/admin-service.ts:48-51 |
| High | Required feature and integration test coverage is incomplete. Mongo-backed integration was skipped; no OTP concurrency, ad reward transaction, achievement, giveaway, analytics, or account deletion workflow tests ran. | server/src/player-api.integration.test.ts:9; TEST_EXECUTION_REPORT.md |
| Medium | The admin shared contract has 21 operations while the backend exposes 40 admin operations. Newer operations need portal contract and UI integration. | shared/contracts/admin/v1/openapi.json; server/src/openapi.ts:2 |
| Medium | OpenAPI has 83 routes but only 7 detailed JSON request schemas and a generic response schema; route-drift checks cover registration, not full payload/response drift. | server/src/openapi.ts:20,36,52; server/src/api-route-drift.test.ts:21 |
| Medium | Achievements have automatic server unlock/reward logic and list endpoints, but no player claim endpoint and no observed client fetch/display path. Giveaways have APIs but no observed client integration. | server/src/modules/achievement-service.ts:7; achievement-routes.ts:26; src/game/cloud.ts:207 |
| Medium | Only Play billing finalization and voided-purchase polling run as workers. Ad reward reconciliation, wallet reconciliation, giveaway processing, session cleanup worker, and retention worker are absent. | server/src/server.ts:15-17; server/src/modules/billing/jobs.ts:79 |
| Medium | Browser player credentials and entitlement cache use localStorage. Native credentials use Android Keystore-backed AES-GCM SharedPreferences. | src/game/cloud.ts:91,134,179; android/app/src/main/java/com/arrows/puzzle/SecureCredentialPlugin.java:21 |
| Low | Client retry is exponential but has no jitter; queued gameplay is sent one event at a time and no batch completion API exists. | src/game/cloud.ts:49,320,554 |
| Low | Frontend production bundle succeeds with a 542.19 kB minified entry chunk, above Vite's 500 kB warning threshold. | BUILD_VERIFICATION_REPORT.md |

No database reconciliation scripts or index checker were run because they require a database URI. Schema/index declarations were inspected statically. No destructive action was taken.

~~~mermaid
flowchart TD
Prompt[26-section source prompt] --> Matrix[Bullet-by-bullet traceability]
Source[Current repository] --> Routes[83 route registrations]
Source --> Models[37 Mongoose models]
Routes --> Tests[Executed checks]
Models --> Findings[Partial, missing, and blocked paths]
Tests --> Findings
Findings --> Docs[Source-linked Markdown audit]
~~~

See [Remaining issues](./REMAINING_ISSUES.md), [Incomplete features](./INCOMPLETE_FEATURES.md), [Build verification](./BUILD_VERIFICATION_REPORT.md), and [Test execution](./TEST_EXECUTION_REPORT.md).
