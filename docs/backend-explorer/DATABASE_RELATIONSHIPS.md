> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [DATABASE_INDEXES](DATABASE_INDEXES.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Database relationships

Relationships below reflect model keys and route queries. MongoDB does not enforce relational foreign keys, and many playerId fields are ObjectIds without declared Mongoose refs.

```mermaid
erDiagram
  PLAYER ||--o{ PLAYER_SESSION : has
  PLAYER ||--o{ PLAYER_IDENTITY : maps
  PLAYER ||--o{ EMAIL_IDENTITY : links
  PLAYER ||--o| PLAYER_PROGRESS : owns
  PLAYER ||--o| COIN_WALLET : owns
  PLAYER ||--o{ COIN_TRANSACTION : records
  PLAYER ||--o{ INVENTORY_ITEM : owns
  PLAYER ||--o{ PURCHASE : makes
  PLAYER ||--o{ ENTITLEMENT : receives
  PLAYER ||--o{ REDEMPTION : claims
  PLAYER ||--o{ SYNC_EVENT : submits
  PLAYER ||--o{ REWARD_CLAIM : claims
  COSMETIC ||--o{ INVENTORY_ITEM : identifies
  REDEEM_CODE ||--o{ REDEMPTION : limits
  GAME_CONFIG ||--o{ CONFIG_VERSION : versions
```

Additional operational records include audit logs, service nonces, migration claims, and email OTP challenges. Some collections have no active feature route (giveaway participants, analytics events). Unique indexes on identity keys, session hashes, player/code redemptions, per-player sync event IDs, purchase token hashes, and daily reward claims provide collision protection and idempotency. See MODEL_AND_SCHEMA_CATALOG.md.
