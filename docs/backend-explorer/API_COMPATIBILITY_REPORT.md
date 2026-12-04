# Api Compatibility Report

**Current status:** PARTIALLY IMPLEMENTED.

Static route manifest and drift test cover method/path registration. Handlers are in feature routers; OpenAPI has few request schemas and generic responses.

## Source path

server/src/openapi.ts:2,20,36; server/src/api-route-drift.test.ts:21; server/src/app.ts:75

## Current execution path

~~~mermaid
sequenceDiagram
participant Client
participant App as Express app
participant Router as Feature router
participant Model as Mongoose model
Client->>App: HTTP request
App->>App: middleware and route mount
App->>Router: parsed request
Router->>Router: Zod and business logic
Router->>Model: query or transaction
Model-->>Router: result
Router-->>Client: JSON response
~~~

For consolidated implementation status and known gaps, see [API CONTRACT VERIFICATION](./API_CONTRACT_VERIFICATION.md).
