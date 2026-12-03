> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# System architecture

Arrows is a Vite/React game packaged for Android with Capacitor. The client owns puzzle play and local saves. Express is a separate Node service backed by MongoDB.

## Runtime topology

```mermaid
flowchart LR
  Player --> Web[Web client]
  Player --> Android[Android app]
  Android --> WebView[Capacitor WebView]
  Web -->|JSON API| API[Express API]
  WebView -->|JSON API| API
  WebView --> Native[Capacitor plugins]
  Native --> Ads[Google Mobile Ads SDK]
  Native --> PlayClient[Google Play Billing]
  API --> DB[(MongoDB)]
  API --> PlayAPI[Google Play Publisher API]
  API --> Resend[Resend email API]
```

## Responsibilities

- src/App.tsx coordinates screens, local game state, auth, purchases, and progress sync. src/game/cloud.ts is the API client.
- src/game/storage.mjs wraps browser localStorage for web and Android WebView.
- android/ contains MainActivity and SecureCredential/FrameRate plugins. Other Capacitor packages provide purchases and ads.
- server/src contains Express startup, middleware, route modules, billing helpers, and Mongoose models.
- shared/contracts contains admin contract material; it does not define the runtime routes.

The client submits reported progress, but the server makes authoritative wallet and paid-entitlement decisions. See ANDROID_BACKEND_COMMUNICATION.md and COMPLETE_DATA_FLOW.md.

Source references: [client app](../../src/App.tsx), [cloud API client](../../src/game/cloud.ts), [Express assembly](../../server/src/app.ts), [server entry](../../server/src/server.ts), and [Mongoose models](../../server/src/database/models).
