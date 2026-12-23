# Complete backend pipeline

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

## Startup

server/src/server.ts connects Mongoose, runs insert-only catalog/reward/achievement seeders, starts HTTP, then starts Play fulfillment and voided-purchase workers. Readiness checks Mongoose connection state and reports billing configuration; it does not verify indexes.

## HTTP request

app.ts attaches request id/logging, Helmet, CORS, 128 KB JSON limit, HTTPS gate in production, and global/route-specific rate limits. Feature routers run Zod checks inline. Player routes use bearer session middleware; admin routes use HMAC middleware and replay nonce storage. Mongoose operations use transactions for wallet/reward/config/migration consistency. Responses are route-specific; final not-found and error middleware are in app.ts.

~~~mermaid
flowchart TD
Start[server.ts] --> Env[Zod env validation]
Env --> Mongo[Connect MongoDB]
Mongo --> Seeds[Cosmetic, daily reward, coin package, achievement defaults]
Seeds --> Listen[Start Express listener]
Listen --> Workers[Play fulfillment and voided purchase workers]
Workers --> Ready[/health/ready reports DB and billing state]
Client[Android/Web client] --> Request[Request id, Helmet, CORS, JSON limit, HTTPS, rate limit]
Request --> Auth{Player or admin auth required?}
Auth -->|player| Bearer[requirePlayer]
Auth -->|admin| HMAC[requireAdminService + nonce]
Auth -->|public/webhook| Route[Feature route validation]
Bearer --> Route
HMAC --> Route
Route --> Txn{Atomic multi-document operation?}
Txn -->|yes| MongoTxn[Mongo transaction and ledger]
Txn -->|no| Query[Validated model query]
MongoTxn --> Response[JSON response]
Query --> Response
Response --> Logs[Finish log with method, route, status, duration]
~~~

There is no distinct controller/repository layer; route nodes are inline Express handlers. See API_CONTRACT_VERIFICATION.md and DATABASE_INTEGRITY_REPORT.md.
