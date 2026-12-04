# Anti Cheat Architecture

**Current status:** PARTIALLY IMPLEMENTED.

Server regenerates eligible puzzles and validates legal arrow exit order before transactionally granting one-time rewards. The server-owned VerifiedProgress gate controls campaign eligibility; client-reported unlockedLevel cannot authorize a reward. Generated completions can be submitted in batches of up to 20.

## Source path

server/src/modules/gameplay/routes.ts:17,48,116,174; verification.ts:4; server/src/modules/players/routes.ts:319,388

## Current execution path

~~~mermaid
flowchart TD
Client[Offline puzzle clear] --> Evidence[eventId + mode/date/level + exitOrder]
Evidence --> Server[Regenerate shared puzzle]
Server --> Legal{Every arrow exits legally?}
Legal -->|no| Reject[422 and risk signal]
Legal -->|yes| Commit[Idempotent completion transaction]
Commit --> Reward[Ledger + progress + achievement evaluation]
Snapshot[Client progress snapshot] -. unverified display/sync data .-> UI[Client progress view]
~~~

For consolidated implementation status and known gaps, see [REMAINING ISSUES](./REMAINING_ISSUES.md).
