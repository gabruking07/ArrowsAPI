# Admin Api Flow

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

Admin API uses HMAC, timestamps, one-use nonces, exact permission mapping and mutation audits. The backend and versioned shared contract each contain 43 operations (v1.1.0). The external portal repository is outside scope. Route coverage is checked; payload and response compatibility is not complete.

## Source path

server/src/middleware/admin-service.ts:38; server/src/routes/admin.ts:22; shared/contracts/admin/v1/openapi.json

## Current execution path

~~~mermaid
sequenceDiagram
participant Portal as Admin service
participant API as Arrows admin API
participant DB as MongoDB
Portal->>API: signed request with scope, timestamp, nonce
API->>API: verify HMAC and expected permission
API->>DB: insert unique nonce
API->>DB: execute authorized route
API->>DB: append audit on mutation
API-->>Portal: data envelope or error
~~~

For consolidated implementation status and known gaps, see [ADMIN INTEGRATION HANDOFF](./ADMIN_INTEGRATION_HANDOFF.md).
