> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [DATABASE_MIGRATION_GUIDE](DATABASE_MIGRATION_GUIDE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Database operations

Route handlers use Mongoose reads, upserts, and transactions. Multi-document changes group state and ledger writes so partial wallet updates are avoided.

## Transaction pattern

```mermaid
sequenceDiagram
  participant Route
  participant Session as Mongoose session
  participant Mongo
  Route->>Session: startSession and withTransaction
  Session->>Mongo: wallet or primary record write
  Session->>Mongo: ledger, inventory, or idempotency write
  Mongo-->>Session: commit or duplicate/transaction error
  Session-->>Route: response decision
```

Examples include cosmetic purchase, daily reward, redeem, IAP grant, sync/migration, admin wallet adjustment, and player deletion. Duplicate key errors commonly represent idempotency conflicts and map to conflict responses. Deletion cascades across subordinate player collections in a transaction; email OTP challenges are not in the deletion list observed in the route.

Startup seeds cosmetics with set-on-insert. Daily reward definitions are read from DailyReward; no default daily reward seed was found in startup scripts. A MongoDB standalone server cannot execute transaction paths; use a transaction-capable deployment.
