> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [SECURITY_ARCHITECTURE](SECURITY_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Authorization flow

Player bearer sessions and signed service-admin requests are separate schemes. Health, public configuration/catalog, and OTP sign-in routes are public.

```mermaid
flowchart LR
  Client[Player client] -->|Bearer credential| PlayerMW[requirePlayer]
  PlayerMW --> Session[Hashed active session]
  Session --> PlayerRoute[Player route]
  Portal[Admin integration] -->|X-Kt signed headers| AdminMW[requireAdminService]
  AdminMW --> Key[Key ID and permission scope]
  Key --> Nonce[Unique request nonce]
  Nonce --> AdminRoute[Admin route]
```

Player access requires a valid bearer shape, matching HMAC hash, live session, and active linked player. Admin calls provide timestamp, nonce, admin ID, permission, app, signature, and optionally key ID. Permission is inferred from route and method; a scoped key must include it. The HMAC input covers the key ID, timestamp, nonce, method, URL, admin ID, permission, app, and JSON body hash. Replayed nonces are rejected.

| Admin operation | Required permission |
| --- | --- |
| Overview read | arrows.overview.read |
| Player read/status | arrows.players.read / arrows.players.suspend |
| Inventory grant/review | arrows.inventory.manage |
| Migration review | arrows.migrations.manage |
| Cosmetic read/manage | arrows.cosmetics.read / arrows.cosmetics.manage |
| Redeem-code read/manage | arrows.redeem_codes.read / arrows.redeem_codes.create |
| Configuration and billing settings | arrows.config.read / arrows.config.manage |
| Wallet transaction read/manage | arrows.coins.read / arrows.coins.manage |
| Purchase read | arrows.purchases.read |

Sensitive admin mutations create audit records. The repository has no standalone human admin UI. See ADMIN_API_FLOW.md.

Source: [player middleware](../../server/src/middleware/player.ts), [admin service middleware](../../server/src/middleware/admin-service.ts), and [environment key validation](../../server/src/config/env.ts).
