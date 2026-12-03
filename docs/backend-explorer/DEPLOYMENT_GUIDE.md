# Deployment Guide

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Build and deploy the API with its environment on a production Mongo replica set; serve client/API over HTTPS; allow only deployed CORS origins; validate indexes and health endpoints. Use /health/live for liveness and /health/ready for traffic readiness.

## Source references

- `server/src/server.ts`
- `server/src/app.ts`
- `package.json`
- `server/package.json`

## Limitations and release notes

No deployment or APK generation was performed. Data rollback requires a separately reviewed recovery plan.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
