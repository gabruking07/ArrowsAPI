# Gameplay Verification Flow

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

For generated campaign, daily and challenge completions, the server validates puzzle identity and exit order, enforces the VerifiedProgress campaign gate, and commits the completion, wallet ledger, reward claim and progress in a transaction. Daily dates are limited to 2026-12-01 through the current UTC date. The batch route accepts up to 20 events and returns per-event outcomes. Custom completions are verified separately and grant no coins.

## Source path

server/src/modules/gameplay/routes.ts; server/src/modules/gameplay/verification.ts; server/src/modules/economy/wallet-ledger.ts

## Current execution path

~~~mermaid
sequenceDiagram
participant App as Game client
participant API as Gameplay route
participant Puzzle as Shared puzzle generator
participant DB as MongoDB
App->>API: Event id, puzzle identity and exit order
API->>Puzzle: Regenerate deterministic puzzle
Puzzle-->>API: Generated level
API->>API: Validate exits and server progression
API->>DB: Transaction: completion, reward, wallet and progress
DB-->>API: Committed balance and revision
API-->>App: Verified result or retry/rejection
~~~

Client-reported unlockedLevel is unverified display/sync data and cannot authorize a campaign reward. MongoDB transaction tests were skipped because no integration database URI was configured. See [ANTI CHEAT ARCHITECTURE](./ANTI_CHEAT_ARCHITECTURE.md).
