# Synchronization Flow

**Current status:** PARTIALLY IMPLEMENTED.

Client persists progress and per-account gameplay events. Generated completions are submitted in batches of at most 20, with per-event retry outcomes. Retries use bounded jitter (base 1 second, exponential growth to 5 minutes, 75%-125% variation). Logout preserves account queues; confirmed account deletion clears them. The server wallet balance and revision are authoritative.

## Source path

src/game/cloud.ts; src/game/syncRetry.mjs; server/src/modules/gameplay/routes.ts; server/src/modules/players/routes.ts

## Current execution path

~~~mermaid
sequenceDiagram
participant App as Capacitor/React
participant Store as Local storage
participant Cloud as cloud.ts
participant API as player sync
App->>Store: Save snapshot and per-account events
Cloud->>API: Submit sync and bounded gameplay batch
API->>API: Verify puzzle evidence and progression
API->>DB: Commit verified state and wallet ledger
API-->>Cloud: Progress plus server wallet revision
Cloud->>Store: Remove confirmed/permanent events
Cloud-->>App: Apply authoritative response
alt network unavailable
Cloud->>Store: Keep pending events
Cloud->>Cloud: Schedule jittered retry
end
alt logout
Cloud->>Store: Preserve queues; clear active identity
end
~~~

For consolidated implementation status and known gaps, see [FRONTEND INTEGRATION REPORT](./FRONTEND_INTEGRATION_REPORT.md).
