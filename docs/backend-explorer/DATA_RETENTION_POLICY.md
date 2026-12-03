# Data Retention Policy

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Analytics expires at 90 days. Sessions expire and can be revoked. Account deletion clears identifying/email/session data and anonymizes identity while preserving wallet, purchase, refund and ledger accounting records; entitlements are deactivated. Purchase tokens persist as keyed hashes.

## Source references

- `server/src/database/models`
- `server/src/modules/players/routes.ts`
- `server/src/modules/billing/play-refunds.ts`

## Limitations and release notes

Align user-facing privacy text and retention periods with legal requirements in operating regions.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
