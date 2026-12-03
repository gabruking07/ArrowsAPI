> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [ENVIRONMENT_SETUP_GUIDE](ENVIRONMENT_SETUP_GUIDE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Email service flow

Email sign-in and account linking use an OTP challenge stored in MongoDB and delivered by Resend. The provider is only required to send the email; account/session creation remains in the API.

```mermaid
sequenceDiagram
  participant Client
  participant PlayerRoute as players/routes.ts
  participant DB as MongoDB
  participant Resend
  Client->>PlayerRoute: POST email/request or link/request
  PlayerRoute->>DB: create challenge with HMAC-hashed code
  PlayerRoute->>Resend: POST email message
  Resend-->>PlayerRoute: accepted or failure
  Client->>PlayerRoute: POST email/verify or link/verify
  PlayerRoute->>DB: check expiry, attempts, and consume challenge
  PlayerRoute->>DB: resolve/create identity and session
  PlayerRoute-->>Client: sign-in session or link result
```

OTP uses a six-digit code, normalized lowercase email, ten-minute expiry, 60-second per-email resend cooldown, and a maximum of five verification attempts. A send failure removes the pending challenge. Email link operations require a current player bearer and reject identity collisions. OTP configuration depends on the Resend API key and sender setting; GET /auth/status reports whether both are available.

The server sends requests to Resend with an Authorization bearer header, but no secret value is documented here. See AUTHENTICATION_FLOW.md and ENVIRONMENT_CONFIGURATION.md.
