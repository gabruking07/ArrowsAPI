> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKGROUND_JOB_ARCHITECTURE](BACKGROUND_JOB_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Backend initialization

The entry point connects to MongoDB before listening, then seeds missing cosmetics. A failed connection or seed prevents the HTTP listener from starting.

## Startup sequence

```mermaid
sequenceDiagram
  participant Proc as Node process
  participant Env as env.ts
  participant DB as MongoDB
  participant Seed as seedCosmetics
  participant App as Express
  Proc->>Env: load and validate environment
  Proc->>DB: mongoose.connect
  DB-->>Proc: connected
  Proc->>Seed: insert missing default cosmetics
  Seed->>DB: set-on-insert catalog writes
  Seed-->>Proc: done
  Proc->>App: listen on configured port
  Proc->>Proc: SIGTERM or SIGINT
  Proc->>App: close listener
  Proc->>DB: disconnect
```

server/src/config/env.ts loads dotenv using ARROWS_ENV_FILE or the configured relative location, validates required settings, parses scoped admin keys, and requires the production MongoDB database name to be arrows_prod. server/src/server.ts awaits connection and seed completion before app.listen. server/src/modules/cosmetics/catalog.ts preserves existing catalog values by seeding only absent records.

Shutdown closes the listener and disconnects Mongoose; a shutdown timer forces exit if close does not finish. See ENVIRONMENT_CONFIGURATION.md.
