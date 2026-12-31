# Player authentication

Player accounts, email identities, sessions, progress, and recovery challenges are stored by the Arrows API in MongoDB. The game supports email one-time codes through Resend when `RESEND_API_KEY` and `EMAIL_OTP_FROM` are configured. Server-side credentials belong in the API environment.

Clients request a code from `/api/v1/player/auth/email/request` and verify it at `/api/v1/player/auth/email/verify`. The API issues an opaque player session credential. Browser clients exchange it for an HTTP-only session cookie. Account recovery requires access to the linked email address.

Use `/api/v1/player/auth/status` to check which authentication providers are configured. Never place `MONGODB_URI`, `PLAYER_TOKEN_PEPPER`, or email provider credentials in the Android application.
