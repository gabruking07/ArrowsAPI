# Purchase Reconciliation

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Durable Play fulfillment jobs retry provider failures. Voided-purchase reconciliation stores cursor, page token, time window and lease; overlap protects against delayed provider visibility. Admin routes expose purchases, refunds and fulfillment retries.

## Source references

- `server/src/modules/billing/jobs.ts`
- `server/src/modules/billing/play-refunds.ts`
- `server/src/routes/admin.ts`
- `server/src/database/models/Operations.ts`

## Limitations and release notes

Monitor job age, failures, unmatched refunds and debt; validate current API quotas and polling needs.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
