> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# File dependency graph

This graph shows the main import and runtime relationships across the API and Android client. It omits UI-only modules unrelated to cloud behavior.

```mermaid
flowchart LR
  Server[server/src/server.ts] --> App[server/src/app.ts]
  App --> Routes[server/src/modules and server/src/routes]
  Routes --> Middleware[server/src/middleware]
  Routes --> Models[server/src/database/models]
  Routes --> Helpers[server/src/modules helper files]
  Client[src/App.tsx] --> Cloud[src/game/cloud.ts]
  Client --> Storage[src/game/storage.mjs]
  Client --> Purchases[src/game/purchases.ts]
  Client --> Ads[src/game/admob.ts]
  Cloud --> Capacitor[Capacitor runtime]
  Capacitor --> MainActivity[Android MainActivity]
  MainActivity --> Secure[SecureCredentialPlugin.java]
  Routes --> Mongo[(MongoDB)]
  Helpers --> Google[Google Play and Resend]
```

The backend and client are separate deployable runtimes. Android packages the client and native plugins; it does not embed the Node API. See SYSTEM_ARCHITECTURE.md and ANDROID_BACKEND_COMMUNICATION.md.
