# KenoraTech Admin handoff

## Import the contract

Consume the directory [shared/contracts/admin/v1](../../shared/contracts/admin/v1/) as the canonical Arrows API v1 bundle. Verify `manifest.json` before publishing the Admin backend. The TypeScript permission union, OpenAPI paths, schemas, capabilities, and synthetic HMAC vector are included. The vector's test key is public test data and must never be configured as an Arrows service key.

The production URL in the OpenAPI document is a target only; deployment and DNS have not been verified. Keep the Arrows API origin configurable in the Admin backend.

## Required proxy permission correction

The current Admin `server/src/integrations/arrows.ts` maps permissions from only the first path segment. That makes both `PATCH /players/{playerId}/migration` and `PATCH /players/{playerId}/inventory/{cosmeticId}` use `arrows.players.suspend`, while the Arrows API requires `arrows.migrations.manage` and `arrows.inventory.manage` respectively. It also does not map `POST /players/{playerId}/inventory`, so a cosmetic grant is rejected by the Admin proxy before it reaches Arrows.

Update the Admin proxy's `permissionFor` implementation to check the complete route before generic `/players` methods, with these exact rules:

| Method and route | Permission |
| --- | --- |
| `PATCH /players/:playerId/migration` | `arrows.migrations.manage` |
| `POST /players/:playerId/inventory` | `arrows.inventory.manage` |
| `PATCH /players/:playerId/inventory/:cosmeticId` | `arrows.inventory.manage` |
| `PATCH /players/:playerId` | `arrows.players.suspend` |
| `GET /players` and `GET /players/:playerId` | `arrows.players.read` |

Keep the Admin role/app-scope authorization and sign the exact path and query string sent to Arrows. This repository intentionally does not modify the separate Admin application.

## Current API coverage

The bundle's `capabilities.json` is the source of truth for supported, partial, and unavailable capabilities. Current routes cover overview, player inspection/status, progress and sync visibility, wallet/ledger, audited coin adjustments, migration claim review, cosmetics and player inventory, purchases, redeem code management, remote configuration, and billing settings. It does not expose giveaway operations, daily-reward administration, coin-package catalog management, audit-log search, or a complete analytics/revenue API. Do not present those as available in the Admin UI.

Existing Arrows routes have not been extended with idempotency keys/reasons for every catalog/configuration mutation. Until that API contract is changed compatibly and the Admin client supplies the new fields, mark those controls accordingly. The current Arrows API is the canonical product contract; the older `docs/admin-integration.md` is a route summary, not a separate protocol.
