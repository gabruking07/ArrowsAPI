# Offline Reward Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Gameplay remains available offline. Account completion evidence is queued locally by account and later validated by the API; client-supplied coin amounts are not accepted. Provider purchases and rewarded ads require online verification. Guest coins are not transferred to a linked account.

## Source references

- `src/game/cloud.ts`
- `src/App.tsx`
- `server/src/modules/gameplay/routes.ts`
- `server/src/modules/rewards/admob-ssv.ts`

## Limitations and release notes

Local storage is not a trust boundary; queued events become rewards only after server acceptance.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
