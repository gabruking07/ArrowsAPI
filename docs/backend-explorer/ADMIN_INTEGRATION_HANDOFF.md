# KenoraTech admin integration handoff

Scope: Arrows backend API only. The external portal repository was not inspected or modified. Backend exposes 40 admin operations; shared contract contains 21 operations, of which 21 match backend method/path entries. 19 backend admin operations are not present in that contract bundle.

## Authentication

Every /api/v1/admin request runs requireAdminService. Send X-Kt-Key-Id, X-Kt-Timestamp (milliseconds), X-Kt-Nonce, X-Kt-Admin, X-Kt-Permission, X-Kt-App (arrows), X-Kt-Signature. Timestamp tolerance is 60 seconds; nonce is unique and retained by TTL. Use ADMIN_SERVICE_KEYS with explicit permission arrays. Legacy ADMIN_SERVICE_SECRET is a compatibility path and does not enforce an explicit per-key scope list.

HMAC canonical text is each value on its own line, in this order:

~~~text
keyId
timestamp
nonce
HTTP_METHOD
originalUrl including query
adminId
permission
arrows
lowercaseHex(SHA256(JSON.stringify(parsedBody) or empty string))
~~~

Signature is lowercase hexadecimal HMAC-SHA256 over the canonical UTF-8 text. Use a fresh random nonce for every request; duplicate nonce returns 409.

## Backend admin operations

| Method | Path | Permission | Request/query shape |
|---|---|---|
| GET | /api/v1/admin/overview | arrows.overview.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/health/diagnostics | arrows.health.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/players | arrows.players.read | Query: page, limit (max 100), status, accountType, q. |
| GET | /api/v1/admin/players/:id | arrows.players.read | Query: page, limit (max 100); player detail and paginated ledger. |
| PATCH | /api/v1/admin/players/:id | arrows.players.suspend | { status: active\|suspended, reason }. |
| POST | /api/v1/admin/players/:id/inventory | arrows.inventory.manage | { cosmeticId, reason }. |
| PATCH | /api/v1/admin/players/:id/inventory/:cosmeticId | arrows.inventory.manage | { approve: boolean, reason }. |
| PATCH | /api/v1/admin/players/:id/migration | arrows.migrations.manage | { decision: approve\|reject, reason }. |
| GET | /api/v1/admin/purchases | arrows.purchases.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/purchases/fulfillment | arrows.purchases.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/purchases/fulfillment/:id/retry | arrows.purchases.manage | No body; failed job id in path. |
| GET | /api/v1/admin/purchases/refunds | arrows.purchases.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/purchases/notifications | arrows.purchases.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/gameplay/risk | arrows.gameplay.read | No body; page/limit query where route implementation documents it. |
| PATCH | /api/v1/admin/gameplay/risk/:id/review | arrows.gameplay.manage | { reason }. |
| GET | /api/v1/admin/transactions | arrows.coins.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/transactions | arrows.coins.manage | { playerId, amount, reason, idempotencyKey }. |
| GET | /api/v1/admin/coin-packages | arrows.coins.read | No body; page/limit query where route implementation documents it. |
| PATCH | /api/v1/admin/coin-packages/:productId | arrows.coins.manage | { coins?, enabled?, displayOrder?, reason }. |
| GET | /api/v1/admin/cosmetics | arrows.cosmetics.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/cosmetics | arrows.cosmetics.manage | Cosmetic schema; see modules/cosmetics/routes.ts. |
| PATCH | /api/v1/admin/cosmetics/:id | arrows.cosmetics.manage | Partial cosmetic schema. |
| GET | /api/v1/admin/redeem-codes | arrows.redeem_codes.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/redeem-codes | arrows.redeem_codes.create | Code, campaign, reward, cap, dates and eligibility. |
| PATCH | /api/v1/admin/redeem-codes/:id | arrows.redeem_codes.create | { enabled: boolean }. |
| GET | /api/v1/admin/configuration | arrows.config.read | No body; page/limit query where route implementation documents it. |
| PATCH | /api/v1/admin/configuration | arrows.config.manage | Strict public configuration object; see modules/configuration/routes.ts. |
| POST | /api/v1/admin/configuration/rollback/:version | arrows.config.manage | { reason }. |
| GET | /api/v1/admin/billing-settings | arrows.config.read | No body; page/limit query where route implementation documents it. |
| PATCH | /api/v1/admin/billing-settings | arrows.config.manage | { packageName?, serviceAccountJson? }. |
| DELETE | /api/v1/admin/billing-settings | arrows.config.manage | No body. |
| GET | /api/v1/admin/achievements | arrows.achievements.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/achievements | arrows.achievements.manage | Achievement definition. |
| PATCH | /api/v1/admin/achievements/:achievementId | arrows.achievements.manage | Optional name, description, rule, active plus reason. |
| GET | /api/v1/admin/analytics/summary | arrows.analytics.read | No body; page/limit query where route implementation documents it. |
| GET | /api/v1/admin/giveaways | arrows.giveaways.read | No body; page/limit query where route implementation documents it. |
| POST | /api/v1/admin/giveaways | arrows.giveaways.manage | Giveaway, dates, prize, cap, status and reason. |
| PATCH | /api/v1/admin/giveaways/:giveawayId | arrows.giveaways.manage | Partial title/prize/dates/cap/status plus reason. |
| POST | /api/v1/admin/giveaways/:giveawayId/draw | arrows.giveaways.manage | { reason }. |
| GET | /api/v1/admin/giveaways/:giveawayId/participants | arrows.giveaways.read | No body; page/limit query where route implementation documents it. |

Successful operations use a JSON { data: ... } envelope. Errors use { error: { code, message } } and may include requestId for app-level not-found. Statuses include 400 validation, 401 authentication, 403 policy, 404 missing resource, 409 conflict/replay, 429 rate limit, and 500/503 internal/dependency failure.

List endpoints with pagination use page/limit; limits cap at 100. Players, transactions, purchases, job/refund/notification/risk lists and giveaway participants report items/page/limit/total where implemented. Do not assume all list operations share pagination.

## Contract and portal work

### Endpoint lifecycle and compatibility

- The 21 operations present in the current shared bundle are the only routes that can be confirmed as contract-covered. The remaining 19 are current backend routes missing from that bundle.
- The repository does not tag routes as newly implemented or modified, and the historical portal contract baseline is not present here. Treat the 19 routes as backend-only integration candidates; do not label them "new" until the portal owner compares its deployed version.
- No admin route is marked deprecated in the current source. The public GET /health readiness alias and GET /api/v1/game/configuration alias are outside the admin API.
- Route registration parity is checked, but request and response payload parity is not complete: the backend OpenAPI manifest has sparse request schemas and generic response schemas. The table below gives route-specific request hints; confirm full Zod schemas and examples with the owning module before implementing portal forms.
- Current DB-backed admin feature families include player/session and inventory review, wallet ledger adjustments, purchase/refund/fulfillment operations, gameplay risk review, coin package and cosmetic configuration, redeem codes, public configuration versions, achievements, giveaways and analytics summaries. Changes generally write ArrowsAudit; draw/claim and other transactional paths are described in their feature reports.

- Existing shared-bundle operations cover overview, player search/detail/status/inventory/migration, transactions, purchases, cosmetics, redeem codes, configuration and billing settings.
- Backend-only operations requiring a portal decision include health diagnostics; purchase fulfillment retry/refund/notification views; gameplay risk review; coin package management; achievements; analytics summary; and giveaway CRUD/draw/participants.
- No admin route is marked deprecated in source. GET /health is a legacy readiness alias and GET /api/v1/game/configuration is a legacy public alias, not admin endpoints.
- Mutations generally write ArrowsAudit with actor, reason, before/after data and request id. Preserve requestId and conflict status behavior in portal error handling.
- Pages to consider: overview/diagnostics; player detail/session/sync status; legacy migration/inventory review; wallet adjustments; coin package settings; purchase/refund/job retry; gameplay risk review; config publish/rollback; achievements; giveaways; analytics; billing settings.
- Current contract artifacts pass contract:test (21 operations, 7 files). Re-export only after portal and backend agree on versioned schemas.

Example request shape for wallet adjustment: POST /api/v1/admin/transactions with { playerId, amount, reason, idempotencyKey }. Player status changes require { status: active|suspended, reason }. Migration decisions require { decision: approve|reject, reason }. Mutation reasons are validated by source schemas.

~~~mermaid
sequenceDiagram
participant Portal as Admin service
participant API as Arrows admin API
participant Nonce as service_nonces
participant DB as Arrows models
Portal->>Portal: build canonical request and HMAC
Portal->>API: request + X-Kt headers
API->>API: timestamp, app, permission and HMAC checks
API->>Nonce: insert one-use nonce
Nonce-->>API: unique or replay conflict
API->>DB: validate and execute authorized operation
API->>DB: append ArrowsAudit for mutation
API-->>Portal: data envelope or structured error
~~~
