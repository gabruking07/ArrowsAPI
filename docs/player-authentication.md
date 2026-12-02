# Player authentication

The Arrows API supports guest sessions and email one-time codes. Phone and Google OAuth sign-in and account-linking endpoints are removed.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure RESEND_API_KEY and EMAIL_OTP_FROM in the server environment. The sender must belong to a verified Resend domain.

Email codes expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.

## Existing accounts

Removing the provider endpoints does not bulk-delete historical identity records or player saves. The account deletion endpoint still removes a player's legacy identity records. Existing guest sessions, email sign-in, cloud progress, and game synchronization remain available.
