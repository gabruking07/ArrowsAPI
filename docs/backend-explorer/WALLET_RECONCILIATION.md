# Wallet Reconciliation

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Wallet writes use balance/debt/revision checks, idempotency keys and CoinTransaction ledger creation in the caller transaction. The read-only audit command compares each wallet with its latest ledger updatedBalance and reports discrepancies; it never repairs data. No database-backed audit or transaction test was run here.

## Source path

server/src/modules/economy/wallet-ledger.ts; server/src/scripts/audit-wallets.ts; server/package.json (db:audit-wallets)

## Current execution path

~~~mermaid
flowchart TD
Request[Reward, spend, purchase or adjustment] --> Validate[Amount and idempotency validation]
Validate --> Txn[Caller database transaction]
Txn --> CAS[Wallet balance, debt and revision check]
CAS --> Ledger[Write CoinTransaction]
Ledger --> State[Related claim or purchase state]
State --> Commit[Commit transaction]
Commit --> Result[Return server balance and revision]
Audit[db:audit-wallets] --> Compare[Compare wallet to latest ledger]
Compare --> Report[Report only; no repair]
~~~

Run `npm --prefix server run db:audit-wallets` only against the intended database. Review reported mismatches before planning a separate repair. See [DATABASE INTEGRITY REPORT](./DATABASE_INTEGRITY_REPORT.md).
