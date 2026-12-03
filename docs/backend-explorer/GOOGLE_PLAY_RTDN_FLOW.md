# Google Play RTDN Flow

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

The RTDN endpoint validates Pub/Sub push OIDC audience and expected service account, records notification idempotency, and independently queries the Publisher API before changing entitlements. Provider push authentication is separate from player session authentication.

## Source references

- `POST /api/v1/webhooks/google-play/rtdn`
- `server/src/modules/billing/rtdn.ts`
- `server/src/config/env.ts`

## Limitations and release notes

Configure a topic/subscription, push identity, GOOGLE_PUBSUB_PUSH_AUDIENCE and GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL in Google Cloud.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
