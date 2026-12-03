# Gameplay Verification Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

A client submits an event ID, mode, puzzle identifier and exit order after a clear. The server validates, stores one completion and applies the configured reward once in a transaction. Duplicate events do not pay twice. Offline completions queue by signed-in account and retry after connectivity returns.

## Source references

- `POST /api/v1/gameplay/complete`
- `POST /api/v1/gameplay/custom-complete`
- `server/src/modules/gameplay`
- `src/game/cloud.ts`
- `src/App.tsx`

## Limitations and release notes

Guest play stays local; custom puzzle clears do not grant coins.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
