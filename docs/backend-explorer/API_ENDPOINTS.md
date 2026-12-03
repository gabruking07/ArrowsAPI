> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [API_COMPATIBILITY_REPORT](API_COMPATIBILITY_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# API endpoint inventory

Runtime routes are registered in server/src/app.ts and its mounted modules. All application API paths use /api/v1. The OpenAPI endpoint is an incomplete stub, not a complete specification.

## Health and public

| Method | Path | Auth |
| --- | --- | --- |
| GET | /health/live | Public |
| GET | /health/ready | Public |
| GET | /health | Public readiness alias |
| GET | /api/v1/game/configuration | Public |
| GET | /api/v1/openapi.json | Public stub |

## Player

| Method | Path | Auth |
| --- | --- | --- |
| GET | /api/v1/player/auth/status | Public |
| POST | /api/v1/player/auth/email/request | Public |
| POST | /api/v1/player/auth/email/verify | Public |
| POST | /api/v1/player/auth/email/link/request | Player bearer |
| POST | /api/v1/player/auth/email/link/verify | Player bearer |
| GET | /api/v1/player/identity | Player bearer |
| GET | /api/v1/player/me | Player bearer |
| POST | /api/v1/player/me/report | Player bearer |
| POST | /api/v1/player/me/delete | Player bearer |
| POST | /api/v1/player/migrate | Player bearer |
| POST | /api/v1/player/sync | Player bearer |
| POST | /api/v1/player/daily-reward/claim | Player bearer |

## Economy, shop, redeem, billing, admin

| Method | Path | Auth |
| --- | --- | --- |
| GET | /api/v1/wallet | Player bearer |
| POST | /api/v1/shop/purchase | Player bearer |
| GET | /api/v1/shop/cosmetics | Public |
| GET, POST | /api/v1/admin/cosmetics | Signed admin |
| PATCH | /api/v1/admin/cosmetics/:id | Signed admin |
| POST | /api/v1/redeem | Player bearer |
| GET, POST | /api/v1/admin/redeem-codes | Signed admin |
| PATCH | /api/v1/admin/redeem-codes/:id | Signed admin |
| POST | /api/v1/billing/verify | Player bearer |
| GET | /api/v1/billing/restore | Player bearer |
| GET, PATCH, DELETE | /api/v1/admin/billing-settings | Signed admin |
| GET | /api/v1/admin/overview | Signed admin |
| GET | /api/v1/admin/players | Signed admin |
| GET, PATCH | /api/v1/admin/players/:id | Signed admin |
| POST | /api/v1/admin/players/:id/inventory | Signed admin |
| PATCH | /api/v1/admin/players/:id/migration | Signed admin |
| PATCH | /api/v1/admin/players/:id/inventory/:cosmeticId | Signed admin |
| GET | /api/v1/admin/purchases | Signed admin |
| GET, POST | /api/v1/admin/transactions | Signed admin |
| GET, PATCH | /api/v1/admin/configuration | Signed admin |

There are 44 reachable method/path entries: 3 health, 1 public configuration, 1 stub, and 39 mounted router entries. The public GET /configuration in modules/configuration/routes.ts is not mounted.

## Request bodies and important query inputs

| Operation | Request body or query shape |
| --- | --- |
| Email request/link request | {email}; strict valid email string |
| Email verify/link verify | {email, code}; sign-in also accepts platform (default unknown); code is six digits |
| Player report | {unlockedLevel, completedLevels, totalCleared}; strict bounded integers |
| Player migrate | {migrationId: legacy-v1, schemaVersion: 1, sourceKeys, claimedCoins, legacyAdsRemoved, unlockedCosmetics, progress}; strict snapshot |
| Player sync | {eventId: UUID, progress}; strict snapshot with counters, stars, best moves, daily dates, cosmetics, custom levels, settings, and updatedAt |
| Daily reward claim | Empty strict object |
| Player delete | {confirm: true} |
| Cosmetic purchase | {cosmeticId, idempotencyKey}; key length 16-100 |
| Redeem | {code}; trimmed and uppercased by server |
| Billing verify | {productId, purchaseToken} |
| Admin player status | {status: active or suspended, reason} |
| Admin inventory grant | {cosmeticId, reason} |
| Admin migration review | {decision: approve or reject, reason} |
| Admin legacy inventory review | {approve, reason} |
| Admin wallet adjustment | {playerId, amount, reason, idempotencyKey} |
| Admin cosmetic create/update | cosmeticId, name, description, category, assetRef, rarity, coinPrice, availability dates, limitedEdition, displayOrder; update is partial and cannot change cosmeticId |
| Admin redeem-code create/toggle | code, campaign, description, rewardType/rewardAmount or cosmeticId, maxRedemptions, startsAt/expiresAt, minLevel, enabled; toggle body is {enabled} |
| Admin configuration publish | Strict full object: maintenance/shop/redeem/giveaway flags, minimum/recommended versions, update message/required flag, interstitial cooldown, rewarded-ad coins, and featureFlags |
| Admin billing settings | {packageName?, serviceAccountJson?}; at least one required; DELETE has no body |

GET /api/v1/admin/players accepts pagination and filters for status, account type, and search. Exact Zod schemas are in [player routes](../../server/src/modules/players/routes.ts), [economy routes](../../server/src/modules/economy/routes.ts), [cosmetic routes](../../server/src/modules/cosmetics/routes.ts), [redeem routes](../../server/src/modules/redeem-codes/routes.ts), [billing routes](../../server/src/modules/billing/routes.ts), [admin routes](../../server/src/routes/admin.ts), and [configuration routes](../../server/src/modules/configuration/routes.ts).
