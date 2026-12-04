# Security verification report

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
| Legacy ADMIN_SERVICE_SECRET allows legacy key to pass any mapped expected permission because it has no scoped permission list. | Admin least-privilege weakness if legacy secret is active. | server/src/middleware/admin-service.ts:48-51 |
| Progress snapshot accepts client unlockedLevel and merges by maximum; gameplay unlock gate trusts that field. | Reward eligibility can be bypassed for later levels after fabricated snapshot, although each submitted arrow exit sequence is still validated. | server/src/modules/players/routes.ts:319,388; progress.ts:20; gameplay/routes.ts:123 |
| Analytics eventType is regex-bounded but not allowlisted. | Event-cardinality and reporting abuse risk. | server/src/modules/analytics-routes.ts:8,37 |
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
