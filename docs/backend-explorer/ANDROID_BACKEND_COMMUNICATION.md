> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [API_COMPATIBILITY_REPORT](API_COMPATIBILITY_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Android to backend communication

Android hosts the same web client in a Capacitor WebView. The client uses fetch in src/game/cloud.ts; native code provides credential storage, purchases, and ads rather than a second API transport.

## Request path

```mermaid
sequenceDiagram
  participant UI as React app
  participant Cloud as src/game/cloud.ts
  participant Store as SecureCredential plugin
  participant API as Express API
  participant Auth as Player middleware
  participant DB as MongoDB
  UI->>Cloud: sign-in, sync, shop, or billing action
  Cloud->>Store: read bearer on native Android
  Store-->>Cloud: credential or empty
  Cloud->>API: JSON request to configured API base
  API->>Auth: resolve bearer for protected route
  Auth->>DB: hashed credential lookup
  API-->>Cloud: JSON response and x-request-id
  Cloud-->>UI: parsed result or handled error
```

SecureCredentialPlugin stores encrypted values in Android SharedPreferences using an AES-GCM key held by Android Keystore. MainActivity registers the plugin. Native credentials are migrated from localStorage when an older stored value is found. Web uses localStorage directly.

Protected requests carry Authorization: Bearer. Public email OTP calls omit it. VITE_ARROWS_API_URL supplies the API base; if absent, cloud requests are disabled. The client applies request abort timeouts and retries queued progress on reconnect, resume, or later saves. Production API calls require HTTPS; app.ts CORS includes Capacitor origins.

Source: [cloud.ts](../../src/game/cloud.ts), [Capacitor configuration](../../capacitor.config.ts), [MainActivity.java](../../android/app/src/main/java/com/arrows/puzzle/MainActivity.java), and [SecureCredentialPlugin.java](../../android/app/src/main/java/com/arrows/puzzle/SecureCredentialPlugin.java).
