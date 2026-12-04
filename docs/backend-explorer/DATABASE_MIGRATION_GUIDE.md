# Database Migration Guide

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

37 models declare collections/indexes and transaction support. Index comparison and guarded debt migration exist but were not run; no general migration runner is present.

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
