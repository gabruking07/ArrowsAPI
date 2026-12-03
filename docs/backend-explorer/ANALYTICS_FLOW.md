# Analytics Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

The client queues account-scoped events with stable IDs and sends batches of at most 50. API validates event names/property bounds, removes likely PII, server timestamps records, and protects IDs from duplicate insertion. Raw events expire after 90 days.

## Source references

- `POST /api/v1/analytics/events/batch`
- `GET /api/v1/admin/analytics/summary`
- `src/game/cloud.ts`
- `server/src/modules/analytics-routes.ts`

## Limitations and release notes

This is a minimal event pipeline, not a warehouse or consent-management system.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
