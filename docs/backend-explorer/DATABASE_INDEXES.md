# Database Indexes

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Models declare unique indexes for identity, wallet, ledger idempotency, purchase tokens, reward claims, achievements, and event IDs. The index checker is read-only; resolve existing duplicates before creating production unique indexes.

## Source references

- `npm --prefix server run db:check-indexes`
- `server/src/database/models`
- `server/src/scripts/check-indexes.ts`

## Limitations and release notes

Schema declarations do not prove production indexes are present.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
