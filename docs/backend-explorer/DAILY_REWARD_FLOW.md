# Daily Reward Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Daily login claims use UTC server day, configured reward amounts and unique player/day claims. Seeds are insert-only to preserve admin changes. Daily challenge puzzle start is separate and fixed in the client to 2026-12-01.

## Source references

- `GET /api/v1/player/daily-reward/history`
- `POST /api/v1/player/daily-reward/claim`
- `server/src/modules/players/daily-rewards.ts`
- `src/game/cloud.ts`

## Limitations and release notes

Daily login and daily puzzle dates are separate systems.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
