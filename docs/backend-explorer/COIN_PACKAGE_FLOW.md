# Coin Package Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Enabled package catalog values determine server-side grant amounts; built-in IDs remain a compatibility fallback. Verified Play grants pass through the authoritative wallet and fulfillment queue.

## Source references

- `GET /api/v1/coin-packages`
- `POST /api/v1/billing/verify`
- `server/src/modules/billing/catalog.ts`
- `server/src/modules/billing/routes.ts`
- `src/game/purchases.ts`

## Limitations and release notes

Product IDs and availability must match Google Play Console.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
