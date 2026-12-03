> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [WALLET_ARCHITECTURE](WALLET_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Redeem code flow

Player redemption validates a code and applies the configured coin or cosmetic reward inside a MongoDB transaction.

```mermaid
sequenceDiagram
  participant Player
  participant API
  participant DB as MongoDB transaction
  Player->>API: POST /api/v1/redeem {code}
  API->>DB: find enabled code within date and capacity
  API->>DB: check player level and prior redemption
  API->>DB: grant wallet/ledger or inventory
  API->>DB: increment code count and write redemption
  DB-->>API: commit
  API-->>Player: reward result
```

The player must satisfy minLevel and cannot redeem the same code twice. The code must be enabled, within start/expiry window, and below its redemption maximum. Coin rewards increase wallet and create CoinTransaction; cosmetic rewards create Inventory. Admin routes list codes, create one with an optional generated code, and toggle enabled state. Admin mutations are audited.

See INVENTORY_FLOW.md and DATABASE_OPERATIONS.md.

Source: [player and admin redeem routes](../../server/src/modules/redeem-codes/routes.ts).
