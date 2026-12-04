# Inventory Flow

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Catalog/shop purchase use availability and wallet ledger. Legacy inventory is pending review; admins can approve/reject and audit decisions.

## Source path

server/src/modules/cosmetics/routes.ts:7; economy/routes.ts:24; players/routes.ts:255; server/src/routes/admin.ts:112,175

## Current execution path

~~~mermaid
flowchart TD
Catalog[GET cosmetics] --> Client[Shop UI]
Client --> Buy[POST shop purchase]
Buy --> Txn[Wallet debit + inventory write]
Legacy[Offline cosmetic claim] --> Pending[legacy_pending_review]
Admin[Approve or reject with reason] --> Review[Status update and audit]
Review --> Snapshot[Sync shows review status]
~~~

For consolidated implementation status and known gaps, see [DATABASE SCHEMA CATALOG](./DATABASE_SCHEMA_CATALOG.md).
