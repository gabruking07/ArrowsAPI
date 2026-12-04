# Database integrity report

- Collection/model preservation is source-visible: 37 models are grouped under five model files; no destructive schema drop appears in reviewed source.
- Wallet mutation uses optimistic balance/debt compare-and-set plus CoinTransaction creation in the caller session; uniqueness on idempotencyKey prevents duplicates.
- Multi-document transactions are used for gameplay completion, daily claims, migration review, redemption, purchase verification, refund, configuration publication, wallet spend/purchase and giveaway draw/claim.
- Index declarations cover uniqueness, query patterns, replay control and TTL for sessions, OTP, service nonces, analytics retention and ad sessions.
- scripts/check-indexes.ts compares declared indexes with a connected database without writes; it was not run because no isolated database was supplied.
- The only migration script is a guarded dry-run/apply for debtBalance initialization. DatabaseMigration is a record model, not a general migration runner.
- No production DB was contacted and no migration was run.

Index declarations: DATABASE_INDEXES.md. Migration limits: DATABASE_MIGRATION_GUIDE.md. Test limits: TEST_EXECUTION_REPORT.md.

~~~mermaid
flowchart TD
Mutation[Coin or reward request] --> Txn[Mongo session transaction]
Txn --> CAS[Wallet balance/debt compare-and-set]
CAS --> Ledger[CoinTransaction + idempotency key]
Ledger --> Claim[RewardClaim or Purchase/Entitlement]
Claim --> Commit[Commit all records]
Commit --> Response[Return committed server balance]
~~~
