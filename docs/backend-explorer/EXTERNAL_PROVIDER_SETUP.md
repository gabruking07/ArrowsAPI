# External Provider Setup

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Google Play: matching products and Android Publisher service access; Pub/Sub topic/subscription and authenticated RTDN push. AdMob: SSV callback and configured reward ad unit. Email: Resend key and verified sender. KenoraTech: scoped service keys and HMAC signing.

## Source references

- `server/src/config/env.ts`
- `server/src/modules/billing`
- `server/src/modules/rewards`
- `docs/backend-explorer/ADMIN_INTEGRATION_HANDOFF.md`

## Limitations and release notes

External account ownership, credentials, callback URLs, catalog entries and sandbox verification remain prerequisites.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
