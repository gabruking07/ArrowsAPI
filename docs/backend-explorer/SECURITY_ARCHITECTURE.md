# Security Architecture

**Current status:** PARTIALLY IMPLEMENTED.

Request ids, Helmet, CORS, JSON cap, HTTPS enforcement, rate limits, player bearer and admin HMAC are present. Legacy admin scopes, client progress trust and API contract breadth remain findings.

## Source path

server/src/app.ts:20,42,49; server/src/middleware/player.ts:20; server/src/middleware/admin-service.ts:38

## Current execution path

~~~mermaid
flowchart TD
Request[HTTP request] --> Middleware[Request id, Helmet, CORS, body/rate limits]
Middleware --> Auth{Auth mode}
Auth -->|player| Player[Hashed bearer session]
Auth -->|admin| Admin[HMAC permission and nonce]
Auth -->|public| Public[Public route validation]
Player --> Handler[Feature handler]
Admin --> Handler
Public --> Handler
Handler --> Error{Success or error?}
Error -->|yes| Envelope[JSON status and error response]
~~~

For consolidated implementation status and known gaps, see [SECURITY VERIFICATION REPORT](./SECURITY_VERIFICATION_REPORT.md).
