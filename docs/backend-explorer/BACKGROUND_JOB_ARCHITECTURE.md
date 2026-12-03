# Background Job Architecture

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

MongoDB-backed Play fulfillment jobs use leases and retries; a separate leased poller paginates voided purchases and persists continuation state. Workers start after DB connection and stop with a bounded wait during shutdown.

## Source references

- `server/src/modules/billing/jobs.ts`
- `server/src/modules/billing/play-refunds.ts`
- `server/src/server.ts`
- `server/src/database/models/Operations.ts`

## Limitations and release notes

These are DB workers rather than an external broker; observe retries and leases.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
