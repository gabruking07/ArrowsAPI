> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [OFFLINE_REWARD_FLOW](OFFLINE_REWARD_FLOW.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Synchronization flow

cloud.ts serializes snapshot submissions, makes a one-time legacy migration, and assigns a stable event ID to queued sync work. Online recovery, app resume, or later progress changes trigger retries.

```mermaid
sequenceDiagram
  participant App
  participant Cloud as cloud.ts queue
  participant API
  participant DB as MongoDB
  App->>Cloud: initializeCloudPlayer(snapshot)
  Cloud->>API: GET /player/me
  API->>DB: load current account
  API-->>Cloud: public player ID
  Cloud->>API: POST /player/migrate when no local marker
  API->>DB: hash claim and create migration record
  Cloud->>API: POST /player/sync with eventId
  API->>DB: merge and record event transactionally
  API-->>Cloud: progress, inventory, entitlements, wallet
  Cloud-->>App: CloudSyncResult
```

The migration marker is scoped to the player ID. Server migration records make identical claims idempotent and reject conflicting replay. Sync event IDs are unique per player; the client retains the queued event after failure and reuses it for the same snapshot. Wallet balance is not accepted from the sync body; the response carries the server wallet.

See DATABASE_OPERATIONS.md and GAME_PROGRESS_FLOW.md.

Source: [cloud client queue and initializeCloudPlayer](../../src/game/cloud.ts), [player sync and migration routes](../../server/src/modules/players/routes.ts), and [progress merge helper](../../server/src/modules/players/progress.ts).
