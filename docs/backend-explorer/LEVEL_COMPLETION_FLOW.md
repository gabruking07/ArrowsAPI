> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [GAMEPLAY_VERIFICATION_FLOW](GAMEPLAY_VERIFICATION_FLOW.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Level completion flow

The client detects completion and applies game rewards locally. A later cloud sync stores a progress summary without verifying the board or move sequence.

```mermaid
sequenceDiagram
  participant Game as Client game
  participant App as App.tsx
  participant Local as Local progress
  participant Cloud as cloud.ts
  participant API as Player sync route
  Game->>App: completion condition reached
  App->>Local: update stars, best moves, unlocks, counters, coins
  Local-->>App: updated saved progress
  App->>Cloud: initializeCloudPlayer when linked
  Cloud->>API: POST /api/v1/player/sync
  API->>API: merge snapshot and record event
  API-->>Cloud: merged progress and authoritative wallet
```

Daily completion stores a date key and varies the local coin award for repeated completion. Campaign, challenge, and custom modes update different local counters. The narrower /player/me/report endpoint also marks data client_reported_unverified. Neither route validates the puzzle itself.

See GAME_PROGRESS_FLOW.md.
