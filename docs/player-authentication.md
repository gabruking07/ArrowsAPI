# Player authentication

The Arrows API supports linked player accounts with email one-time codes. Guest accounts are not created, and gameplay requires sign-in. Phone and Google OAuth sign-in and account-linking endpoints are removed.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure RESEND_API_KEY and EMAIL_OTP_FROM in the server environment. The sender must belong to a verified Resend domain.

Email codes expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.

## Existing accounts

Legacy guest records are retained. Do not run the `delete:guest-accounts` command against a production database as part of this implementation. Any future account migration or deletion requires a reviewed backup, an explicit migration plan, and approval before production data is changed.

Signing out clears the active device cache, credentials, pending sync snapshots, migration markers, and account-specific caches. A reviewable local backup of older `v2`/`v3` saves is retained under `arrows_puzzle_legacy_backup_v1`; the app does not automatically import it into a different account. Signing in restores progress from the selected linked account.
