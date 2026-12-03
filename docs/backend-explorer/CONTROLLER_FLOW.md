> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Controller flow

There is no separate controller directory or controller class layer. Route modules register Express handlers directly; a handler commonly validates, applies rules, accesses models, and builds the response.

```mermaid
flowchart LR
  App[app.ts route mount] --> Router[Express router]
  Router --> Middleware[Player or admin middleware]
  Middleware --> Handler[Inline route handler]
  Handler --> Schema[Zod request schema]
  Handler --> Helper[Focused helper when present]
  Handler --> Model[Mongoose model]
  Model --> DB[(MongoDB)]
  Handler --> Response[JSON response]
```

Examples include player handlers in modules/players/routes.ts, wallet handlers in modules/economy/routes.ts, and admin review handlers in routes/admin.ts. players/progress.ts, billing/google-play.ts, billing/settings.ts, and cosmetics/catalog.ts are helpers, not controllers. This describes the existing code shape; it does not imply a controller layer exists. See BACKEND_ARCHITECTURE.md.
