# Security verification report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

## Controls observed

- Zod validates environment at startup; production URI database name is constrained to arrows_prod.
- Express has Helmet, allowlisted CORS, 128 KB strict JSON limit, production HTTPS gate, global and route-specific rate limits, request id and generic not-found/error handlers.
- Player credentials are random bearer values stored as keyed hashes; sessions have expiry/revocation. Middleware rejects inactive, deleted and unlinked players.
- OTP values are random six-digit values, HMAC-hashed, expire, use bounded attempts and are sent through Resend when configured.
- Admin HMAC binds key id, timestamp, nonce, method, original URL, admin id, permission, service and JSON body hash; comparison is timing-safe and nonce is unique.
- AdMob callback checks original signed query bytes and Google public key; Play RTDN verifies authenticated push identity.
- Purchase tokens are hashed for lookup; pending finalization token material is encrypted and excluded from normal selections/responses.

## Findings

| Finding | Risk | Evidence |
|---|---|---|
| Legacy ADMIN_SERVICE_SECRET is supported for compatibility. | It grants only the explicit permission names listed in ADMIN_SERVICE_LEGACY_PERMISSIONS; scoped ADMIN_SERVICE_KEYS remain preferred. | server/src/config/env.ts; server/src/middleware/admin-service.ts |
| Progress snapshot accepts client unlockedLevel and merges by maximum. | The value is marked unverified and does not authorize campaign rewards; verified gameplay progression uses VerifiedProgress. Client display/sync fields still originate from the client. | server/src/modules/players/routes.ts; server/src/modules/gameplay/routes.ts |
| Analytics events are restricted to the supported completion event and account consent is required. | Current event type and properties are allowlisted; database retention and privacy deletion behavior still need integration tests. | server/src/modules/analytics-routes.ts |
| Browser credentials and Remove Ads cache use localStorage. | Browser-origin XSS/storage compromise can read/tamper with local cache; server still verifies purchases and wallet. | src/game/cloud.ts:91,179 |
| CORS callback reports generic Error for a disallowed origin; final error handler returns 500. | Incorrect error classification; browser still receives no allowlisted CORS response. | server/src/app.ts:44,90 |
| Broad automated security cases were not run. | Cross-account, OTP replay, webhook authentication, rate-limit and oversized payload coverage remains unverified. | TEST_EXECUTION_REPORT.md |

No credential values are copied into these docs. See SECURITY_ARCHITECTURE.md and ENVIRONMENT_REQUIREMENTS.md.

~~~mermaid
sequenceDiagram
participant Client
participant App as Express middleware
participant Auth as Player/HMAC auth
participant Route as Feature route
participant DB as MongoDB
Client->>App: HTTPS request + JSON
App->>App: request id, Helmet, CORS, body limit, rate limits
App->>Auth: bearer or signed service request
Auth->>DB: session lookup or nonce insert
Auth-->>Route: scoped principal
Route->>DB: validated operation/transaction
DB-->>Route: state
Route-->>Client: data or structured error
~~~
