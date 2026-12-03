# Admin Integration Handoff

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

The portal uses scoped signed service requests, separate from player auth: X-Kt-Key-Id, X-Kt-Timestamp, X-Kt-Nonce, X-Kt-Admin, X-Kt-Permission, X-Kt-App, X-Kt-Signature. The API checks canonical HMAC, timestamp, replay nonce, admin/app identity, and permission.

## Source references

- `server/src/middleware/admin-service.ts`
- `server/src/config/env.ts`
- `server/src/openapi.ts`

## Limitations and release notes

The KenoraTech portal source is external. Provision least-privilege arrows.<resource>.<read|manage|suspend|create> permissions and test in staging.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
