# Admin Api Flow

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

Admin API uses HMAC, timestamps, nonce, mapped permissions and mutation audits. Backend has 40 admin operations; shared bundle has 21. Portal repository is outside scope.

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
