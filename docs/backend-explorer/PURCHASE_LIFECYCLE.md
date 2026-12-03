# Google Play Purchase Lifecycle

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Android linked-account purchase launches include a deterministic SHA-256 obfuscated account ID. The API verifies the token, product/state/quantity and returned account ID, writes grant/entitlement transactionally, and queues consume or acknowledge work. Duplicates are idempotent and cannot be claimed by another player.

## Source references

- `POST /api/v1/billing/verify`
- `GET /api/v1/billing/restore`
- `server/src/modules/billing`
- `src/game/purchases.ts`
- `src/game/cloud.ts`

## Limitations and release notes

Google Play products, service-account access, test track, and Play Console settings require external configuration.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
