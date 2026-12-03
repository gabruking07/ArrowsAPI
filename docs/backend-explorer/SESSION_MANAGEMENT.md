# Session Management

**Updated:** 2026-12-04  
**Status:** Implemented in repository; production verification may require external setup.

## Current behavior

Email OTP creates a player credential stored as a server-side hash and associated with a device session. APIs list sessions, revoke one session, revoke current session, or revoke all sessions. Client logout also removes local credentials and transient caches.

## Source references

- `GET /api/v1/player/sessions`
- `DELETE /api/v1/player/sessions/:sessionId`
- `POST /api/v1/player/logout`
- `POST /api/v1/player/logout-all`
- `server/src/modules/players/routes.ts`

## Limitations and release notes

Legacy credential compatibility remains until old credentials expire; plan any forced migration.

Related: [Implementation Status](IMPLEMENTATION_STATUS.md) · [Production Readiness](PRODUCTION_READINESS.md) · [Final Verification Checklist](FINAL_VERIFICATION_CHECKLIST.md).
