> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [ANTI_CHEAT_ARCHITECTURE](ANTI_CHEAT_ARCHITECTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Game workflows

Puzzle play and board generation are client-side. The API does not receive moves or independently decide whether a puzzle was solved.

```mermaid
flowchart LR
  Puzzle[Local puzzle/game state] --> Clear[Client detects level clear]
  Clear --> Save[Update local stars, counters, coins, dates]
  Save --> LocalStorage[Browser localStorage repository]
  Save -->|linked and sync enabled| Cloud[cloud.ts snapshot]
  Cloud --> API[POST /api/v1/player/sync]
  API --> Merge[Merge and persist reported progress]
  Merge --> Result[Progress and authoritative wallet]
  Result --> Cloud
```

The client holds campaign, daily, timed challenge, and custom-level state. Selected progress and settings are included in cloud snapshots. Server merge is persistence, not gameplay validation. Daily challenge date selection is in src/game/puzzleGenerator.ts; DAILY_CHALLENGE_START_DATE is 2026-12-01. The API stores reported completion-date keys but does not enumerate historical challenge dates. This daily puzzle availability window is separate from the login streak reward claimed at /api/v1/player/daily-reward/claim.

See LEVEL_COMPLETION_FLOW.md and SYNCHRONIZATION_FLOW.md.

Source: [puzzle generator and daily date cutoff](../../src/game/puzzleGenerator.ts), [client game state](../../src/App.tsx), and [local storage adapter](../../src/game/storage.mjs).
