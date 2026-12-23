# Background Job Architecture

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** PARTIALLY IMPLEMENTED.

Startup seeds defaults and starts two Play workers; liveness/readiness and request-finish logs exist. Other job families, index verification and several requested metrics are absent.

## Source path

server/src/server.ts:11; server/src/app.ts:20,62; server/src/modules/billing/jobs.ts:79

## Current execution path

~~~mermaid
flowchart TD
Start[server.ts] --> Mongo[Connect MongoDB]
Mongo --> Seed[Safe defaults]
Seed --> HTTP[Start listener]
HTTP --> Billing[Play fulfillment worker]
HTTP --> Refunds[Voided purchase worker]
HTTP --> Health[/health/live and /ready]
HTTP --> Logs[Structured request logs]
~~~

For consolidated implementation status and known gaps, see [PRODUCTION READINESS](./PRODUCTION_READINESS.md).
