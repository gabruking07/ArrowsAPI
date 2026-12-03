> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [GAMEPLAY_VERIFICATION_FLOW](GAMEPLAY_VERIFICATION_FLOW.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Game progress flow

Game state is saved locally. With cloud sync enabled, the client builds a bounded snapshot and the API merges selected fields into PlayerProgress.

```mermaid
flowchart TD
  Local[SavedProgress] --> Snapshot[makeProgressSnapshot]
  Snapshot --> API[POST /api/v1/player/sync]
  API --> Merge[mergeProgressSnapshot]
  Merge --> Stored[(PlayerProgress)]
  Merge --> Response[CloudSyncResult]
  Response --> AppMerge[mergeCloudProgress]
  AppMerge --> UI[Client game state]
```

The snapshot includes unlocked/completed levels, clears, hints, streaks, perfect clears, challenge count, per-level stars and best moves, daily dates, unlocked cosmetics, custom levels, settings, and timestamp. The server takes maximums for monotonic counters, unions dates and cosmetics with caps, keeps the lower best-move count, merges custom levels by ID or serialized value, and accepts settings only when incoming timestamps are newer. Timestamp ties preserve stored values. The client uses the server wallet and verified entitlements when applying the response.

These values remain client-reported progress, not proof of gameplay. See LEVEL_COMPLETION_FLOW.md and SYNCHRONIZATION_FLOW.md.

Source: [client cloud snapshot and merge caller](../../src/game/cloud.ts), [server merge helper](../../server/src/modules/players/progress.ts), and [sync route](../../server/src/modules/players/routes.ts).
