# Achievement Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Insert-only seeded definitions are evaluated from verified gameplay completions. Achievements are stored as server_verified; configured coin prizes use the wallet ledger. Public routes list definitions and the signed-in player’s achievements.

## Source references

- `GET /api/v1/achievements`
- `GET /api/v1/achievements/me`
- `server/src/modules/achievement-service.ts`
- `server/src/modules/achievement-routes.ts`

## Limitations and release notes

A complete player-facing achievements UI is outside this backend/API change.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
