> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Service layer flow

There is no general-purpose service layer. Focused helpers hold logic reused or isolated from inline route handlers.

```mermaid
flowchart TD
  PlayerRoutes[players/routes.ts] --> Merge[players/progress.ts]
  CatalogRoutes[cosmetics/routes.ts] --> Seed[cosmetics/catalog.ts]
  BillingRoutes[billing/routes.ts] --> Settings[billing/settings.ts]
  BillingRoutes --> Verify[billing/google-play.ts]
  ConfigRoutes[configuration/routes.ts] --> Crypto[configuration-crypto.ts]
  Helpers --> Models[Mongoose models]
  Models --> DB[(MongoDB)]
```

progress.ts merges snapshots. catalog.ts defines defaults and seed behavior. billing/settings.ts resolves persisted settings and environment fallback, encrypting service-account JSON. billing/google-play.ts maps products and verifies purchases. configuration-crypto.ts encrypts and decrypts configuration secrets. Auth, sync, wallet purchase, redeem, migration, and daily reward rules mostly remain inside route handlers.

See DATABASE_OPERATIONS.md, SYNCHRONIZATION_FLOW.md, and IN_APP_PURCHASE_FLOW.md.
