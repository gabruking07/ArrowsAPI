# KenoraTech Admin integration contract

The canonical versioned bundle is now [`shared/contracts/admin/v1/`](../shared/contracts/admin/v1/), with an OpenAPI document, JSON schemas, TypeScript types, exact permissions, capability status, synthetic HMAC test vector, and checksum manifest. See [`docs/integration/ADMIN_INTEGRATION.md`](integration/ADMIN_INTEGRATION.md) for the signing specification and [`docs/integration/ADMIN_HANDOFF.md`](integration/ADMIN_HANDOFF.md) for the separate Admin proxy changes required to route inventory and migration permissions correctly. This older file remains a concise operational summary.

The separate KenoraTech Admin portal calls the Arrows API for game data. The Firestore release handles those requests on the existing Render API origin. Store the Arrows service secret in the portal backend. Configure `https://admin.kenoratech.com` in `CORS_ORIGINS` as needed. [Render Free deployment](render-free-deployment.md)

## Signed service requests

Create a scoped key with `npm run bootstrap:admin-key` from `server/`. Store the JSON map in the Arrows API's `ADMIN_SERVICE_KEYS` secret and the same key secret only in the Admin backend secret store. The portal backend should create a fresh timestamp (milliseconds), random nonce and request signature for each call. The signed canonical text is:

```text
keyId\ntimestamp\nnonce\nHTTP_METHOD\noriginalUrl\nadminId\npermission\narrows\nsha256(JSON.stringify(body) or empty string)
```

Sign that UTF-8 text with HMAC-SHA256 and the scoped key secret; send the lowercase hexadecimal signature in `X-Kt-Signature`. Also send `X-Kt-Key-Id`, `X-Kt-Timestamp`, `X-Kt-Nonce`, `X-Kt-Admin`, `X-Kt-Permission`, and `X-Kt-App: arrows`. The API checks timestamp skew, key scope, request signature and one-time nonce. Do not forward these credentials to an untrusted browser.

## Player routes

Base URL: `https://<arrows-api-host>/api/v1/admin`.

| Method and path | Scope | Use |
| --- | --- | --- |
| `GET /overview` | `arrows.overview.read` | Counts and backend integration status. |
| `GET /players?page=1&limit=25&q=...&status=active&accountType=linked` | `arrows.players.read` | Paginated/searchable linked player list. Search matches public player ID or username. |
| `GET /players/:playerId?page=1&limit=25` | `arrows.players.read` | Player registration and last-active details, progress trust, wallet, paged transaction history, inventory, Play purchases, entitlements, redemptions, achievements and migration state. |
| `PATCH /players/:playerId` | `arrows.players.suspend` | Suspend or restore with `{ "status": "suspended", "reason": "..." }`. |
| `POST /players/:playerId/inventory` | `arrows.inventory.manage` | Audited cosmetic grant with `{ "cosmeticId": "...", "reason": "..." }`. |
| `PATCH /players/:playerId/inventory/:cosmeticId` | `arrows.inventory.manage` | Approve a legacy claim with `{ "approve": true, "reason": "..." }`. |
| `PATCH /players/:playerId/migration` | `arrows.migrations.manage` | Record a legacy coin-claim review with `{ "decision": "approve", "reason": "..." }` or `reject`. Approval records the decision but does not change the wallet; use a separate audited coin transaction if funds are approved. |
| `PATCH /players/:playerId/recovery` | `arrows.migrations.manage` | Restore campaign access or a daily challenge completion using `level`, `dailyCompletion` in `YYYY-MM-DD` format, or both. Supply an audit `reason` and an optional verified legacy `email`. |
| `POST /transactions` | `arrows.coins.manage` | Audited coin adjustment with a signed integer `amount` (positive grant, negative deduction), reason and idempotency key. Deductions cannot make the wallet negative. |
| `GET /transactions?page=1&limit=25` | `arrows.coins.read` | Global paginated coin ledger. |
| `GET /purchases?page=1&limit=25` | `arrows.purchases.read` | Verified Play purchase details without purchase tokens. |

The existing API also provides admin catalog, redeem-code and game-configuration routes. A 409 means an idempotency key or nonce was already used; retry state-changing calls with the same transaction idempotency key and a new signed request nonce.

Admin user identity and role checks remain the portal's responsibility. The API records the supplied authenticated portal admin ID on each audited change; only the portal server should be able to sign those requests.

In the updated portal, use **Arrows → Players → Inspect** to restore progress and **Arrows → Economy** to adjust coins. KenoraTech Admin continues to use its own MongoDB connection for portal accounts and settings.
