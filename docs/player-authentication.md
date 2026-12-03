# Player authentication

The Arrows API supports linked player accounts with email one-time codes. Guest accounts are not created, and gameplay requires sign-in. Phone and Google OAuth sign-in and account-linking endpoints are removed.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure RESEND_API_KEY and EMAIL_OTP_FROM in the server environment. The sender must belong to a verified Resend domain.

Email codes expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.

## Existing accounts

Legacy guest accounts and their player records can be permanently removed from `server/` after building the API with `npm run build`, then running `npm run delete:guest-accounts -- --confirm-delete-guest-accounts`. The cleanup removes each guest's sessions, identities, progress, wallet, transactions, purchases, rewards, and other player-owned records. The command requires the explicit confirmation flag.

Signing out clears this device's saved player progress, profile name, credentials, pending sync snapshots, migration markers, and account-specific caches. Signing in again restores progress from the selected linked account. Local game saves from older guest sessions are cleared when the app starts without a linked account.
