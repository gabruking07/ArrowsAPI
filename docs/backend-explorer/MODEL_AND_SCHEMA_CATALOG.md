# Model And Schema Catalog

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

The current source exports 41 Mongoose models. Index comparison is read-only; db:migrate-backend-v2 defaults to dry-run and has test-database apply guards. Neither command was run against a database here.

## Source path

server/src/database/models/; server/src/scripts/check-indexes.ts:1; server/src/scripts/migrate-wallet-debt.ts:1

## Current execution path

~~~mermaid
flowchart TD
Feature[Feature route] --> Session[Mongo ClientSession]
Session -->|where required| Writes[Wallet, ledger, claim or audit writes]
Writes --> Commit[Commit atomically]
Indexes[Declared schema indexes] --> Check[check-indexes.ts read-only compare]
Check -. No DB URI supplied .-> NotRun[Not executed]
~~~

For consolidated implementation status and known gaps, see [DATABASE INTEGRITY REPORT](./DATABASE_INTEGRITY_REPORT.md).
