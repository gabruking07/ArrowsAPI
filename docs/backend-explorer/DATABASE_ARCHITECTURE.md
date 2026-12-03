> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [DATABASE_INDEXES](DATABASE_INDEXES.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Database architecture

MongoDB is accessed through Mongoose models in server/src/database/models. There are 29 model/collection definitions grouped across Player, Economy, Operations, Content, and SystemSetting modules.

```mermaid
flowchart TD
  Routes[Express route handlers] --> PlayerModels[Player models]
  Routes --> EconomyModels[Economy models]
  Routes --> OpsModels[Operations models]
  Routes --> ContentModels[Content models]
  Routes --> Setting[SystemSetting model]
  PlayerModels --> Mongo[(MongoDB collections)]
  EconomyModels --> Mongo
  OpsModels --> Mongo
  ContentModels --> Mongo
  Setting --> Mongo
```

Related records commonly carry ObjectId-valued playerId fields, but many schemas do not declare Mongoose ref metadata. Relationships in DATABASE_RELATIONSHIPS.md are logical based on route queries and keys, not enforced foreign keys.

Mongoose transactions protect wallet and ledger changes, purchase grants, daily reward claims, sync, migration, redeem, and account deletion. The MongoDB deployment therefore needs transaction support. See DATABASE_OPERATIONS.md and MODEL_AND_SCHEMA_CATALOG.md.

Source: [model directory](../../server/src/database/models), [server initialization](../../server/src/server.ts), and [route implementation](../../server/src/modules).
