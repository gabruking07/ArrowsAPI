> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [PURCHASE_LIFECYCLE](PURCHASE_LIFECYCLE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# In-app purchase flow

The native purchase plugin obtains Google Play transactions. The backend independently verifies purchase tokens with the Google Play Publisher API before granting a product.

```mermaid
sequenceDiagram
  participant App
  participant Play as Google Play Billing
  participant API
  participant Google as Google Play Publisher API
  participant DB as MongoDB
  App->>Play: purchase product
  Play-->>App: transaction and purchase token
  App->>API: POST /api/v1/billing/verify
  API->>Google: lookup product purchase
  Google-->>API: product, state, quantity
  API->>DB: prevent duplicate token use
  API->>DB: record purchase and grant coins or entitlement
  API-->>App: verified result
  App->>Play: consume coin purchase or acknowledge entitlement
```

Known product IDs map to fixed coin amounts; remove_ads maps to an entitlement. The server hashes tokens for duplicate detection, rejects token reuse by another player, validates product ID, purchase state, and quantity, then grants in a transaction. Coin purchases are consumed after database commit; remove_ads purchases are acknowledged. The API does not store raw purchase tokens in admin listing responses.

Billing must be configured for verification. Google API client errors for invalid/missing purchases and upstream failures are mapped separately. See AD_REMOVAL_FLOW.md and EXTERNAL_INTEGRATIONS.md.

Source: [client purchase integration](../../src/game/purchases.ts), [client cloud verification](../../src/game/cloud.ts), [billing verification route](../../server/src/modules/billing/routes.ts), and [Google Play verifier](../../server/src/modules/billing/google-play.ts).
