# Arrows Security Audit

Prepared 2027-01-01 from client storage and network code, Android plugins, server middleware/routes and database schemas.

## Existing safeguards

- Production API enforces HTTPS and uses Helmet, CORS origin checks, JSON body size bounds, global rate limits and additional auth/email endpoint limits.
- Player API routes use authenticated player middleware. Admin routes use the admin service authentication layer.
- Analytics require stored user consent, strict event schemas, bounded batches and fixed event properties. Revocation clears stored analytics; MongoDB applies a 90-day TTL.
- Purchase and ad reward value is server verified. Play Games auth code exchange happens on the server. Client-reported balances are not authoritative for protected operations.
- Android credential storage encrypts credential values with AES-GCM and an Android Keystore key. API logs omit bodies and include a request ID, route and response metadata.
- Release signing credentials and Play Games configuration use environment variables. Release build fails rather than emitting an unsigned release artifact when signing is not configured.

## Residual risks and operational checks

- Browser/local storage still contains player/session markers, pending sync and analytics queues, and cached game data. Treat those values as modifiable; continue server validation and avoid storing long-lived secrets there.
- Account deletion intentionally retains some purchase/economy/security records as the privacy policy describes; retention period and legal basis need an owner decision and operational confirmation.
- Confirm reverse proxy trust settings and log retention in the production host. Request metadata can still be linkable to account activity in context.
- Verify admin secrets, OAuth credentials, database access and email provider keys only in deployment secret storage; no production dashboard values can be verified from the source tree.
- Physical-device security review should verify backup behavior, app data clearing, account deletion, notification permission prompts, and Play Games test-account access.

## Changes

This audit made UMP errors stop AdMob initialization. See `ADMOB_COMPLIANCE_AUDIT.md` for details.
