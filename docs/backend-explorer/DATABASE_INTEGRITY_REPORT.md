# Database integrity report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

- Current model inventory contains 41 mongoose.model exports across five model source files.
- Wallet mutation uses balance/debt/revision checks and idempotent CoinTransaction creation in the caller transaction.
- Multi-document transactions cover selected gameplay, rewards, migration review, redemption, billing, configuration and giveaway paths.
- Index declarations cover unique identifiers, query patterns and TTL records for sessions, OTP, nonces and retention.
- db:check-indexes compares declared indexes against a connected database; it was not run here.
- db:migrate-backend-v2 defaults to dry-run and includes test-database apply restrictions, a migration record and a lock. It has not been run against any database.
- db:audit-wallets is read-only and reports wallet/ledger mismatches without repair.
- No production database was contacted and no migration or index operation was run.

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
