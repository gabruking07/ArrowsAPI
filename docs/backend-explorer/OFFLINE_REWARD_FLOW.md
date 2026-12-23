# Offline Reward Flow

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** PARTIALLY IMPLEMENTED.

Offline gameplay events are stored in an account-keyed queue and generated completions are submitted in batches of up to 20. The server verifies each puzzle and awards only eligible rewards through the wallet ledger. Retry uses bounded jitter, from a one-second base to a five-minute cap. Logout preserves the account queue; confirmed account deletion removes it. The server wallet balance and revision remain authoritative.

## Source path

src/game/cloud.ts; src/game/syncRetry.mjs; server/src/modules/gameplay/routes.ts; server/src/modules/players/routes.ts

## Current execution path

~~~mermaid
sequenceDiagram
participant App as Capacitor/React
participant Store as Local storage
participant Cloud as cloud.ts
participant API as player sync
participant DB as MongoDB
App->>Store: save progress and pending events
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
~~~

Generated completion events are removed after confirmed or permanent outcomes. Retryable events remain queued. See [GAMEPLAY VERIFICATION FLOW](./GAMEPLAY_VERIFICATION_FLOW.md) and [SYNCHRONIZATION FLOW](./SYNCHRONIZATION_FLOW.md).
