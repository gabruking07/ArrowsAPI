# Redeem Code Flow

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Redemption validates date, cap, player level and uniqueness; coin or inventory grant and redemption count are committed in one transaction.

## Source path

server/src/modules/redeem-codes/routes.ts:15; database/models/Content.ts:6,10

## Current execution path

~~~mermaid
flowchart TD
Player[POST /redeem] --> Validate[Normalize code and validate schema]
Validate --> Eligibility[Dates, level, capacity, prior redemption]
Eligibility --> Txn[Mongo transaction]
Txn --> Reward[Wallet ledger or inventory]
Reward --> Record[Increment cap and insert Redemption]
Record --> Response[Return reward result]
~~~

For consolidated implementation status and known gaps, see [API ENDPOINT CATALOG](./API_ENDPOINT_CATALOG.md).
