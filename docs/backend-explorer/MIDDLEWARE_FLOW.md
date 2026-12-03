> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [SECURITY_ARCHITECTURE](SECURITY_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Middleware flow

Shared middleware is configured in server/src/app.ts. Player and admin checks run at router or route level.

```mermaid
flowchart TD
  Req[HTTP request] --> Shared[Request ID, Helmet, CORS, JSON, HTTPS, rate limit]
  Shared --> Router{Mounted route}
  Router --> Player{Player protected?}
  Player -->|Yes| Bearer[requirePlayer]
  Bearer --> Hash[HMAC credential lookup]
  Hash --> Active{Active linked player and session?}
  Active -->|No| RejectPlayer[401 authentication error]
  Active -->|Yes| Handler[Inline handler]
  Router --> Admin{Admin path?}
  Admin --> Signature[requireAdminService]
  Signature --> Nonce[Timestamp, scope, signature, nonce checks]
  Nonce -->|Invalid| RejectAdmin[Auth or replay error]
  Nonce -->|Valid| Handler
  Router -->|Public| Handler
  Handler --> Error[Central error handler]
```

Player middleware hashes the bearer credential with HMAC-SHA256 and the configured pepper, checks a non-revoked unexpired session, supports a legacy player hash, and requires active linked account state. It attaches internal and public player IDs and updates last-active fields asynchronously.

Admin middleware determines permission from method/resource, validates X-Kt headers and signature, enforces the accepted timestamp window, then stores a unique ServiceNonce to prevent replay. See AUTHORIZATION_FLOW.md. Shared request handling is in BACKEND_PIPELINE.md.
