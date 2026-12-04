# Synchronization Flow

**Current status:** PARTIALLY IMPLEMENTED.

Client persists progress and per-player pending events, retries with capped exponential delay, and receives server wallet state. Retry lacks jitter; queued completions flush one by one.

## Source path

src/game/cloud.ts:41,194,308,501,554; server/src/modules/players/routes.ts:388; progress.ts:20

## Current execution path

~~~mermaid
sequenceDiagram
participant App as Capacitor/React
participant Store as Local storage
participant Cloud as cloud.ts
participant API as player sync
App->>Store: save progress and pending events
Cloud->>API: submit event/snapshot
API->>API: deduplicate and merge progress
API-->>Cloud: progress plus server wallet
Cloud-->>App: apply response
alt network unavailable
Cloud->>Store: retain pending event and retry
end
~~~

For consolidated implementation status and known gaps, see [FRONTEND INTEGRATION REPORT](./FRONTEND_INTEGRATION_REPORT.md).
