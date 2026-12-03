> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [SESSION_MANAGEMENT](SESSION_MANAGEMENT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Player workflows

Player routes cover email identity, account snapshots, client progress reports, legacy migration, synchronization, daily rewards, and account deletion.

```mermaid
stateDiagram-v2
  [*] --> Anonymous
  Anonymous --> OTP: request code
  OTP --> LinkedActive: verify code
  LinkedActive --> LinkedActive: link identity or sync
  LinkedActive --> Suspended: admin status update
  Suspended --> LinkedActive: admin status update
  LinkedActive --> Deleted: confirmed delete
```

GET /player/me returns the profile, authoritative wallet, progress, inventory, active entitlements, and migration summary. POST /player/me/report accepts limited progress marked client_reported_unverified. POST /player/migrate imports legacy progress and cosmetic claims; claimed legacy coins remain review data and paid entitlements are not trusted. POST /player/sync merges a snapshot and records an idempotent event. POST /player/daily-reward/claim awards a configured reward once per UTC date. POST /player/me/delete requires confirm true and removes subordinate data in a transaction.

See AUTHENTICATION_FLOW.md, GAME_PROGRESS_FLOW.md, and SYNCHRONIZATION_FLOW.md.

Source: [player routes](../../server/src/modules/players/routes.ts) and [Player models](../../server/src/database/models/Player.ts).

Sign-out is client-side credential removal; no sign-out API route is mounted. The player deletion endpoint is a separate destructive account workflow.
