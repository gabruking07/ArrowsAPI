> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [WALLET_ARCHITECTURE](WALLET_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Coins and rewards flow

The wallet is authoritative on the server for linked players. Client-only gameplay rewards modify local progress first; transactions that the backend supports update wallet and ledger together. The client also keeps a local coin cache keyed by player public ID and merges the displayed balance with the returned cloud balance using the larger value; server purchase checks still use the MongoDB wallet.

```mermaid
flowchart TD
  Daily[Daily reward claim] --> Wallet[Server wallet]
  Redeem[Coin redeem code] --> Wallet
  IAP[Verified coin product] --> Wallet
  Shop[Cosmetic purchase] -->|deduct| Wallet
  Admin[Admin adjustment] --> Wallet
  Wallet --> Ledger[CoinTransaction ledger]
  Legacy[Legacy claimed coins] --> Review[Migration review only]
  AdReward[Client rewarded-ad or level coins] --> Local[Local progress]
  Local -->|reported sync excludes wallet authority| API[Player sync]
  API --> ServerWallet[Server wallet returned]
```

GET /api/v1/wallet returns the server balance. Daily reward, redeem, purchase verification, cosmetic purchase, and admin adjustment handlers write transaction records with their wallet changes. Legacy coin claims are recorded for review and are not credited by migration. Level and ad rewards are client state and are not independently credited by backend endpoints.

See INVENTORY_FLOW.md, REDEEM_CODE_FLOW.md, and IN_APP_PURCHASE_FLOW.md.

Source: [economy routes](../../server/src/modules/economy/routes.ts), [daily reward route](../../server/src/modules/players/routes.ts), [redeem route](../../server/src/modules/redeem-codes/routes.ts), [billing route](../../server/src/modules/billing/routes.ts), and [client reward state](../../src/App.tsx).

The local cache is written by saveLocalCoinBalance and read by getLocalCoinBalance in cloud.ts. Email sign-in uses the player ID from the returned session to load that per-account cache. It is a client reconciliation aid, not the server ledger. The server creates a zero wallet for a new email-linked player; existing account balance comes from the wallet record.
