> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Backend architecture

The API is Express with Mongoose. Route modules combine Zod validation, business decisions, and persistence in inline handlers. Focused helper modules isolate snapshot merging, catalog seeding, billing, and configuration encryption.

## Runtime module graph

```mermaid
flowchart TD
  Server[server.ts] --> App[app.ts]
  Server --> Seed[cosmetics/catalog.ts]
  App --> Players[players/routes.ts]
  App --> Economy[economy/routes.ts]
  App --> Cosmetics[cosmetics/routes.ts]
  App --> Redeem[redeem-codes/routes.ts]
  App --> Billing[billing/routes.ts]
  App --> Admin[routes/admin.ts]
  Admin --> AdminSubrouters[Economy, cosmetics, redeem, config, billing settings]
  Players --> Progress[players/progress.ts]
  Billing --> BillingHelpers[billing/settings.ts and google-play.ts]
  Routes --> Models[database/models]
  Models --> Mongo[(MongoDB)]
```

## Route mounts

| Mount | Module | Effective prefix |
| --- | --- | --- |
| /api/v1/player | modules/players/routes.ts | /api/v1/player |
| /api/v1 | modules/economy/routes.ts | /api/v1 |
| /api/v1/shop | modules/cosmetics/routes.ts | /api/v1/shop |
| /api/v1 | modules/redeem-codes/routes.ts | /api/v1 |
| /api/v1 | modules/billing/routes.ts | /api/v1 |
| /api/v1/admin | routes/admin.ts | /api/v1/admin |

Admin route subrouters are mounted inside routes/admin.ts. modules/configuration/routes.ts also exports a public router, but app.ts imports it without mounting it. The reachable public configuration handler is directly defined in app.ts.

There is no general controller/repository layer. Multi-document changes use MongoDB transactions, so the deployment must support transactions. See SERVICE_LAYER_FLOW.md and CONTROLLER_FLOW.md.

Source references: [app.ts](../../server/src/app.ts), [server.ts](../../server/src/server.ts), [admin router](../../server/src/routes/admin.ts), [player routes](../../server/src/modules/players/routes.ts), [economy routes](../../server/src/modules/economy/routes.ts), [cosmetic routes](../../server/src/modules/cosmetics/routes.ts), [redeem routes](../../server/src/modules/redeem-codes/routes.ts), and [billing routes](../../server/src/modules/billing/routes.ts).
