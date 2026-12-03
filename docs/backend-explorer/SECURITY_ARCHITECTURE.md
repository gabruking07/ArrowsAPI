# Security Architecture

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Player credentials are stored as peppered hashes and scoped to revocable expiring sessions. Admin service calls use a signed HMAC scheme with key ID, timestamp, nonce, admin, permission, and app headers. AdMob SSV and Google Pub/Sub OIDC use provider-specific verification, not player login.

## Source references

- `server/src/config/env.ts`
- `server/src/middleware`
- `server/src/modules/rewards/admob-ssv-signature.ts`
- `server/src/modules/billing/rtdn.ts`

## Limitations and release notes

Automated checks do not replace provider IAM review, secret rotation, or production penetration testing.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
