# Api Compatibility Report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** PARTIALLY IMPLEMENTED.

The API manifest contains 93 registered method/path operations. Feature routers validate requests and coordinate model or transaction work. OpenAPI currently defines 12 detailed request bodies and a generic response envelope for most operations.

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
