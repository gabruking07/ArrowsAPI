# Remaining issues

Prioritized source findings. Recommendations are for a later implementation task; no fixes are applied here.

| Priority | Issue | Evidence | Recommended follow-up |
|---|---|---|---|
| Critical | Player sync/report can raise unlockedLevel with client-reported data; completion checks eligibility against this value. | server/src/modules/players/routes.ts:319,388; progress.ts:20; gameplay/routes.ts:123 | Derive unlock progression only from verified completions; retain legacy snapshot as explicitly untrusted display data. |
| High | ADMIN_SERVICE_SECRET legacy mode does not enforce a per-key scope list. | server/src/middleware/admin-service.ts:48-51 | Migrate integrations to scoped ADMIN_SERVICE_KEYS and constrain or retire legacy mode. |
| High | Required DB-backed verification is unavailable; no isolated replica-set URI supplied. | server/src/player-api.integration.test.ts:9 | Run the suite only against a dedicated transaction-capable test MongoDB. |
| High | Achievement claim and visible client flow are missing; giveaway client flow is missing. | achievement-routes.ts:26; src/game/cloud.ts has no achievement/giveaway request path | Decide whether auto-grant is the intended product contract; wire corresponding existing UI and error states. |
| High | Required background jobs are missing for ad reward reconciliation, wallet integrity, giveaways, session cleanup and retention. | server/src/server.ts:15-17; modules/billing/jobs.ts:79 | Define durable job state, retry, idempotency and ownership before deployment. |
| Medium | OpenAPI has sparse request schemas and generic response schema. | server/src/openapi.ts:20,36,52 | Generate schemas from Zod definitions and add contract tests for payload and response drift. |
| Medium | Admin contract exposes 21 operations while backend admin surface has 40. | shared/contracts/admin/v1/openapi.json; API_ENDPOINT_CATALOG.md | Coordinate the external portal update and contract bundle version before using new admin pages. |
| Medium | Analytics eventType is regex-bounded but not allowlisted. | server/src/modules/analytics-routes.ts:8,37 | Add an event allowlist and safe cardinality policy. |
| Medium | Giveaway listing changes scheduled rows to active during GET; no explicit cancellation state exists in schema. | server/src/modules/giveaway-routes.ts:20; database/models/Content.ts:15 | Move state transitions to an idempotent worker and define cancellation semantics. |
| Medium | User deletion leaves financial/economy and redemption records keyed by internal playerId; this is pseudonymization rather than full erasure. | server/src/modules/players/routes.ts:481 | Document retention/legal basis and consider anonymizing retained identifiers without breaking accounting audit. |
| Medium | Remove Ads restore is asynchronous; foreground app-open ad may be attempted before restore finishes. Browser cache can be edited. | src/App.tsx:1013,1029; src/game/cloud.ts:91; src/game/admob.ts:399 | Gate ad entry until entitlement check settles; treat browser cache as a hint only. |
| Low | Offline retry is exponential without jitter; offline completion queue sends one event at a time. | src/game/cloud.ts:49,554 | Add jitter and bounded batch sync if measured needs justify it. |
| Low | Vite entry chunk exceeds 500 kB warning threshold. | BUILD_VERIFICATION_REPORT.md | Review code splitting after measuring launch effect. |
| Blocked | No Android SDK at configured ANDROID_HOME, so debug APK build could not run. | BUILD_VERIFICATION_REPORT.md | Install/configure SDK and repeat assembleDebug. |
| External | Resend, Play Billing/RTDN and AdMob live configuration cannot be verified from this source-only audit. | EXTERNAL_CONFIGURATION_BLOCKERS.md | Verify deployment-side keys, app registration, products, callback URLs and authorized identities. |

~~~mermaid
flowchart TD
P[Client progress snapshot] --> S[/player/sync or /player/me/report]
S --> U[unlockedLevel max-merge]
U --> G[/gameplay/complete eligibility check]
G --> V[Puzzle exit sequence verified]
V --> R[Reward transaction]
U -. Risk: unlock source is unverified .-> G
~~~
