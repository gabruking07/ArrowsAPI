# AdMob Server-Side Verification Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

An authenticated player requests a short-lived reward session. The app passes the session ID as custom data; the API verifies Google’s signed callback, session, player, ad unit and server-set amount, then credits the wallet once.

## Source references

- `POST /api/v1/ad-rewards/session`
- `GET /api/v1/ad-rewards/session/:sessionId`
- `GET /api/v1/ad-rewards/ssv`
- `server/src/modules/rewards`
- `src/game/admob.ts`

## Limitations and release notes

Set rewardedAdCoins and rewardedAdUnitId and verify the live AdMob callback configuration.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
