> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Function dependency graph

This graph follows named source helpers and route entry points; it is not a call graph for every internal statement.

```mermaid
flowchart TD
  AppInit[server.ts startup] --> Connect[mongoose.connect]
  AppInit --> Seed[seedCosmetics]
  App[app.ts] --> Readiness[sendReadiness]
  Readiness --> BillingConfigured[billingConfigured]
  ClientInit[initializeCloudPlayer] --> Once[initializeCloudPlayerOnce]
  Once --> Credential[getCredential]
  Once --> Snapshot[makeProgressSnapshot]
  Once --> Legacy[createLegacyClaim]
  Once --> Request[request]
  PlayerAuth[requirePlayer] --> Hash[hashPlayerCredential]
  SyncRoute[POST player/sync] --> Merge[mergeProgressSnapshot]
  VerifyRoute[POST billing/verify] --> Settings[getGooglePlayConfiguration]
  VerifyRoute --> Verify[verifyProductPurchase]
  Verify --> Validate[validateProductPurchaseResponse]
  VerifyRoute --> Consume[consumeProductPurchase]
  VerifyRoute --> Ack[acknowledgeProductPurchase]
  AdminMW[requireAdminService] --> Nonce[ServiceNonce uniqueness]
```

Other important entry functions include requestCloudEmailOtp, verifyCloudEmailOtp, purchaseCloudCosmetic, claimCloudDailyReward, and deleteCloudAccount in src/game/cloud.ts. Route handlers are inline in their module files. See FILE_DEPENDENCY_GRAPH.md.
