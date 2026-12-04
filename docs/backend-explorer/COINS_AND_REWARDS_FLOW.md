# Coins And Rewards Flow

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Wallet writes use compare-and-set, idempotency keys, refund debt and ledger creation in caller transaction. Pure calculation tests pass; Mongo transaction tests were skipped.

## Source path

server/src/modules/economy/wallet-ledger.ts:6,21; economy/routes.ts:12,24,58; database/models/Economy.ts:3,6

## Current execution path

~~~mermaid
flowchart TD
Request[Reward, spend, purchase] --> Validate[Amount and idempotency validation]
Validate --> Txn[Mongo transaction]
Txn --> CAS[Wallet compare-and-set]
CAS --> Ledger[CoinTransaction]
Ledger --> Claim[RewardClaim or purchase state]
Claim --> Result[Return authoritative balance]
~~~

For consolidated implementation status and known gaps, see [DATABASE INTEGRITY REPORT](./DATABASE_INTEGRITY_REPORT.md).
