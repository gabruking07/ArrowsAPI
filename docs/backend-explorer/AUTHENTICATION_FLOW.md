# Authentication Flow

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

OTP request/verification, session issuance/revocation and bearer middleware are present. Resend delivery requires deployment configuration; OTP/session DB flows were not integration-tested.

## Source path

server/src/modules/players/routes.ts:34,123,131,274; server/src/middleware/player.ts:16,20; src/game/cloud.ts:372,384

## Current execution path

~~~mermaid
sequenceDiagram
participant UI as React UI
participant Cloud as cloud.ts
participant API as player routes
participant DB as MongoDB
UI->>Cloud: enter email and code
Cloud->>API: request OTP and verify
API->>DB: hashed challenge and identity
API->>DB: create hashed session
API-->>Cloud: credential and snapshot
Cloud-->>UI: linked player
~~~

For consolidated implementation status and known gaps, see [SECURITY VERIFICATION REPORT](./SECURITY_VERIFICATION_REPORT.md).
