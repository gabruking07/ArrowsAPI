> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [LEGACY_MIGRATION_FLOW](LEGACY_MIGRATION_FLOW.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Inventory flow

Inventory represents cosmetic ownership with a status and source. It can be created by coin purchases, redeem codes, admin grants, or legacy claims subject to review.

```mermaid
flowchart LR
  CoinPurchase[Coin purchase] --> Verified[Verified inventory]
  Redeem[Cosmetic redeem code] --> Verified
  AdminGrant[Admin grant] --> Verified
  LegacyClaim[Migration claim] --> Pending[legacy_pending_review]
  Review[Admin approve] --> Verified
  Sync[Player sync claims] --> ClaimCheck[Free defaults or catalog validation]
  ClaimCheck -->|verified free default| Verified
  ClaimCheck -->|paid/unverified claim| Pending
  Verified --> Snapshot[Player snapshot and client cosmetics]
```

The default free IDs include classic_ink, classic_dots, and pure_white; catalog items with zero price can also be recognized as free. Other client claims remain pending review. Admin grant can create a verified item or promote an existing pending claim. An admin approval route settles the pending migration; a false approval value returns without rejecting or changing the item. See ADMIN_API_FLOW.md and COSMETIC_PURCHASE_FLOW.md.

Source: [player inventory and claim handling](../../server/src/modules/players/routes.ts), [admin inventory review](../../server/src/routes/admin.ts), and [inventory model](../../server/src/database/models/Economy.ts).
