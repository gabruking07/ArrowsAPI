> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [WALLET_ARCHITECTURE](WALLET_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Cosmetic purchase flow

The public catalog is served from MongoDB. A linked online player buying a paid cosmetic uses the server wallet; free or local-only purchases follow client state logic.

```mermaid
sequenceDiagram
  participant UI as Shop UI
  participant Cloud as cloud.ts
  participant API as POST /shop/purchase
  participant DB as MongoDB transaction
  UI->>Cloud: purchaseCloudCosmetic(cosmeticId)
  Cloud->>API: player bearer and idempotency key
  API->>DB: validate catalog, ownership, wallet
  API->>DB: debit wallet, add inventory, write ledger
  DB-->>API: commit
  API-->>Cloud: purchased and new balance
  Cloud-->>UI: update local cosmetics and balance
```

The client first loads /player/me to scope a locally persisted idempotency key. The server rejects unavailable/owned items, insufficient funds, or conflicting idempotency reuse. Success deducts coins, creates verified Inventory, and writes a spend CoinTransaction in one transaction. Catalog reads filter availability and release/expiry dates. The admin create schema enforces a minimum coin price.

See INVENTORY_FLOW.md and COINS_AND_REWARDS_FLOW.md.

Source: [client purchase call](../../src/game/cloud.ts), [client shop handler](../../src/App.tsx), [economy purchase route](../../server/src/modules/economy/routes.ts), and [catalog routes](../../server/src/modules/cosmetics/routes.ts).
