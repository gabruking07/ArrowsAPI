# Legacy Migration Flow

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Progress is merged as client-reported-unverified; legacy coins stay pending admin review and inventory starts pending review. Coin approval grants once through the ledger; rejection is final.

## Source path

server/src/modules/players/routes.ts:336,360; server/src/routes/admin.ts:133,149,175

## Current execution path

~~~mermaid
flowchart TD
Client[POST migration snapshot] --> Record[Idempotent MigrationRecord]
Record --> Coins[Coin claim review_required]
Record --> Items[legacy_pending_review inventory]
Admin[Approve/reject with reason] --> Decision{Final review state?}
Decision -->|approve coin| Ledger[Single wallet ledger grant]
Decision -->|reject| Rejected[Final rejected state]
Items --> Review[Approve or reject inventory]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
