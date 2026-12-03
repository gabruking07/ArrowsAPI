# Backend Folder Structure

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Backend modules are capability-oriented: auth/player, economy, gameplay, billing, rewards, configuration, analytics, achievements, giveaways, cosmetics, redeem codes, admin, database models, and scripts. Some new modules are flat under modules/ while established modules use nested folders.

## Source references

- `server/src/app.ts`
- `server/src/config`
- `server/src/database/models`
- `server/src/middleware`
- `server/src/modules`
- `server/src/routes`
- `server/src/scripts`

## Limitations and release notes

The code is not a complete controller/service/repository separation.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
