# Legacy Migration Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

One-time linked-account migration records an untrusted legacy snapshot. Coins await review; cosmetics are marked legacy-pending-review; progress is reported rather than treated as verified. Admin review applies accepted coin changes through the wallet ledger.

## Source references

- `POST /api/v1/player/migrate`
- `POST /api/v1/player/me/report`
- `server/src/modules/players/routes.ts`
- `server/src/routes/admin.ts`

## Limitations and release notes

Client storage is untrusted evidence and must not be imported as verified wallet balance.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
