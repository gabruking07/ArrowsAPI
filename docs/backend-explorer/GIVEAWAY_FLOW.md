# Giveaway Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Admins create/update giveaways; signed-in players join once; admin draws use cryptographic randomness; winners claim once transactionally. Participant records are server-side.

## Source references

- `GET /api/v1/giveaways`
- `POST /api/v1/giveaways/:giveawayId/join`
- `POST /api/v1/giveaways/:giveawayId/claim`
- `server/src/modules/giveaway-routes.ts`

## Limitations and release notes

Real-world prize fulfillment and giveaway rules require an external process and jurisdiction review.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
