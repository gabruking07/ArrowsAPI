# Anti-Cheat Architecture

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Campaign/daily/challenge boards are regenerated server-side; server validates board exits and legal ordering and controls rewards. Custom puzzle evidence is checked for structure, solvability, and exit order but custom clears award no coins. Invalid evidence can create reviewable risk records.

## Source references

- `server/src/modules/gameplay/verification.ts`
- `server/src/modules/gameplay/routes.ts`
- `src/game/puzzleGenerator.ts`
- `server/src/routes/admin.ts`

## Limitations and release notes

Campaign eligibility still uses server-held reported progress that may originate from older client sync; campaign history is not fully replay-simulated.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
