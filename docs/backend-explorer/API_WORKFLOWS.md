> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_REFACTORING_REPORT](BACKEND_REFACTORING_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# API workflows

This page groups live routes by operation. The server uses JSON success/error envelopes. Business rules and body schemas are detailed in each workflow page and the linked source.

## Account and sync

```mermaid
flowchart LR
  OTP[Email OTP] --> Session[Player session]
  Session --> Me[GET player/me]
  Me --> Migration[POST player/migrate]
  Migration --> Sync[POST player/sync]
  Sync --> Snapshot[Progress, inventory, entitlements, wallet]
  Config[GET game/configuration] --> Cache[Client reference cache]
```

Sign-in verifies a code and returns a bearer credential plus account snapshot. Cloud initialization loads the account, submits a first legacy claim if needed, then syncs an idempotent event. Configuration and cosmetics are public and cached locally.

## Economy and entitlements

- GET /api/v1/wallet returns the server balance.
- POST /api/v1/shop/purchase deducts coins and grants a cosmetic transactionally.
- POST /api/v1/player/daily-reward/claim claims the configured UTC-day reward.
- POST /api/v1/redeem applies a configured code reward once per player.
- POST /api/v1/billing/verify checks a purchase with Google Play and grants coins or remove_ads. GET /api/v1/billing/restore lists active entitlements.

## Admin operations

All /api/v1/admin routes pass signed service-admin authentication. They cover overview, player lookup/status, inventory and migration review, purchases, wallet ledger adjustments, catalog, redeem codes, configuration, and billing settings.

The broader public GET /configuration handler in modules/configuration/routes.ts is unmounted. The reachable public handler is defined directly in app.ts and its safe defaults contain only maintenanceMode, shopAvailable, and redeemCodesAvailable. The mounted admin GET/PATCH configuration handlers use the broader validated configuration object. See ADMIN_API_FLOW.md and ERROR_HANDLING.md.
