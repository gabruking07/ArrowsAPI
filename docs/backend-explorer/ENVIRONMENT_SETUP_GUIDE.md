# Environment Setup Guide

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Server loads ARROWS_ENV_FILE or secret/server/arrows.env. Required: MONGODB_URI, PLAYER_TOKEN_PEPPER and CONFIG_ENCRYPTION_KEY (each 32+ chars), plus ADMIN_SERVICE_KEYS or ADMIN_SERVICE_SECRET. Production DB name must be arrows_prod.

## Source references

- `Optional: Google Play package/service JSON, Pub/Sub audience/email, Resend key/from, token TTL and CORS_ORIGINS. Keep secrets out of source control and client VITE values.`

## Limitations and release notes

server/src/config/env.ts

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
