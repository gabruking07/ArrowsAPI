# Purchase Reconciliation

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

Backend verifies purchase state/product with Google Play, records purchase and coin/entitlement state, and queues acknowledgement/consumption. Refund polling and RTDN reconcile voided products.

## Source path

server/src/modules/billing/routes.ts:14; jobs.ts:7,79; play-refunds.ts:19,93; rtdn.ts:27

## Current execution path

~~~mermaid
sequenceDiagram
participant App as Native purchase plugin
participant API as billing verify
participant Play as Google Play API
participant DB as MongoDB
App->>API: productId and purchase token
API->>Play: verify token/product/state
Play-->>API: verified purchase
API->>DB: purchase and wallet/entitlement
DB-->>App: verified result
API->>Play: worker acknowledge or consume
~~~

For consolidated implementation status and known gaps, see [EXTERNAL CONFIGURATION BLOCKERS](./EXTERNAL_CONFIGURATION_BLOCKERS.md).
