# Environment Configuration

**Current status:** IMPLEMENTED BUT NOT FULLY TESTED.

Public projection has safe defaults, version/ETag caching and a legacy alias. Admin publish/rollback validates, snapshots, updates active config and audits in a transaction.

## Source path

server/src/modules/configuration/routes.ts:7,42,46,71

## Current execution path

~~~mermaid
flowchart TD
Admin[PATCH configuration] --> Validate[Strict Zod fields]
Validate --> Txn[Mongo transaction]
Txn --> Version[Insert ConfigVersion]
Version --> Active[Update active GameConfig]
Active --> Audit[Append ArrowsAudit]
Client[GET configuration] --> Projection[Safe projection and ETag]
~~~

For consolidated implementation status and known gaps, see [API CONTRACT VERIFICATION](./API_CONTRACT_VERIFICATION.md).
