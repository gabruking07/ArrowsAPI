> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [SESSION_MANAGEMENT](SESSION_MANAGEMENT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Authentication flow

Player sign-in uses email one-time codes. Successful verification returns a random bearer credential once; PlayerSession stores the keyed hash. Protected player routes require a linked and active account.

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant Resend
  participant DB as MongoDB
  Client->>API: GET auth/status
  API-->>Client: emailOtpConfigured
  Client->>API: POST auth/email/request
  API->>DB: store hashed OTP challenge
  API->>Resend: send message
  Client->>API: POST auth/email/verify
  API->>DB: consume valid challenge
  API->>DB: find or create player and identity
  API->>DB: create session credential hash
  API-->>Client: credential, public ID, cloud snapshot
```

The email is normalized to lowercase. A six-digit code is stored as a keyed hash, has a short expiry, resend cooldown, and attempt limit. Verification consumes the challenge atomically. Existing identities resolve their player; first sign-in creates a linked player, identity, and zero wallet. A legacy identity mapping can be migrated during lookup.

Link email request/verify requires a current bearer and checks identity collisions. Native Android saves the bearer through SecureCredential; web stores it in localStorage. See EMAIL_SERVICE_FLOW.md and AUTHORIZATION_FLOW.md.

There is no server sign-out route. The client logoutCloudPlayer action clears the local credential and transient account caches; the server session is not revoked by that client-only operation and remains governed by its server-side validity checks. Account deletion is a separate authenticated API operation.

Source: [player auth routes](../../server/src/modules/players/routes.ts), [player middleware](../../server/src/middleware/player.ts), and [client auth calls](../../src/game/cloud.ts).
