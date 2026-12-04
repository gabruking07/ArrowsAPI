# Session Management

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Session records are hashed, expire, can be revoked individually or in bulk, and are checked on player routes. No expired-session worker exists; TTL is declared.

## Source path

server/src/modules/players/routes.ts:274,281,288,299; server/src/middleware/player.ts:20; server/src/database/models/Player.ts:19

## Current execution path

~~~mermaid
sequenceDiagram
participant Client
participant Middleware as requirePlayer
participant DB as PlayerSession
Client->>Middleware: Bearer credential
Middleware->>DB: HMAC hash and active session lookup
DB-->>Middleware: player/session state
Middleware-->>Client: allow or 401
Client->>DB: logout revokes session
~~~

For consolidated implementation status and known gaps, see [SECURITY VERIFICATION REPORT](./SECURITY_VERIFICATION_REPORT.md).
