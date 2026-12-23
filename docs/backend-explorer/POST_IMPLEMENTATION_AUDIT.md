# Post-implementation audit

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

> Historical audit baseline. The initial scope statement below describes the documentation-only audit before the final correction. The counts and findings have since been updated against current source; the detailed correction history and verification limits are in [FINAL CORRECTION REPORT](./FINAL_CORRECTION_REPORT.md).

## Scope and method

This is an independent source audit of the current frontend, Capacitor Android wrapper, shared game logic, Express/Mongoose backend, MongoDB model/index declarations, API contract, and game-facing integrations. The prior 26-section prompt was present as an attachment and is used by the complete traceability matrix.

The initial audit pass changed only Markdown and did not touch application, Android, external-admin or database records. The final correction later changed app/backend source as documented in FINAL_CORRECTION_REPORT.md. Database-backed integration remains unrun because ARROWS_TEST_MONGODB_URI is unset; no production DB was contacted.

## Verified counts

- Master-prompt bullet requirements traced: 650. See REQUIREMENTS_TRACEABILITY_MATRIX.md for each line and status.
- Registered API method/path operations and OpenAPI manifest entries: 93; static route-drift test passed.
- Mongoose model declarations: 41.
- Current backend-explorer Markdown file count: 96, including the three final correction reports.
- Current unit test definitions: 34 distinct passes (15 root/script and 19 server); the security command repeats two; one database integration test was skipped. Details in TEST_EXECUTION_REPORT.md.

## Findings

| Severity | Finding | Evidence |
|---|---|---|
| High | Database-backed transaction and lifecycle tests remain incomplete; the configured MongoDB integration test was skipped. | TEST_EXECUTION_REPORT.md |
| Medium | Client progress remains unverified display/sync data. Server campaign rewards use VerifiedProgress; legacy admin authentication also requires an explicit permission allowlist. | server/src/modules/players/routes.ts; server/src/modules/gameplay/routes.ts; server/src/config/env.ts |
| Medium | The shared admin contract now has 43 operations matching 43 backend admin routes, but deployed portal adoption is unverified. | shared/contracts/admin/v1/openapi.json; ADMIN_INTEGRATION_HANDOFF.md |
| Medium | OpenAPI has 93 routes and 12 detailed request schemas; most responses remain generic and route drift checks do not prove full payload compatibility. | server/src/openapi.ts; server/src/api-route-drift.test.ts |
| Medium | Achievement claims, giveaway participation and account analytics consent have player API and client paths; Mongo lifecycle and device behavior remain untested. | server/src/modules/achievement-routes.ts; server/src/modules/giveaway-routes.ts; src/game/cloud.ts |
| Medium | Play finalization, voided-purchase reconciliation and giveaway lifecycle workers are present. Broad retention and session cleanup workers remain incomplete. | server/src/server.ts; server/src/modules/giveaway-service.ts |
| Medium | Native credentials use secure storage and browser sign-in uses a session-cookie exchange. Browser cache and account lifecycle still need UI/security integration testing. | src/game/cloud.ts; src/game/secureCredential.ts |
| Low | Client retry uses bounded jitter and generated gameplay batches of up to 20; cross-account recovery still needs integration coverage. | src/game/cloud.ts; src/game/syncRetry.mjs |
| Low | Frontend production bundle succeeds with a 563.15 kB minified entry chunk, above Vite's 500 kB warning threshold. | BUILD_VERIFICATION_REPORT.md |

No database reconciliation scripts or index checker were run because they require a database URI. Schema/index declarations were inspected statically. No destructive action was taken.

~~~mermaid
flowchart TD
Prompt[26-section source prompt] --> Matrix[Bullet-by-bullet traceability]
Source[Current repository] --> Routes[93 route registrations]
Source --> Models[41 Mongoose models]
Routes --> Tests[Executed checks]
Models --> Findings[Partial, missing, and blocked paths]
Tests --> Findings
Findings --> Docs[Source-linked Markdown audit]
~~~

See [Remaining issues](./REMAINING_ISSUES.md), [Incomplete features](./INCOMPLETE_FEATURES.md), [Build verification](./BUILD_VERIFICATION_REPORT.md), and [Test execution](./TEST_EXECUTION_REPORT.md).
