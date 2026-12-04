# Final correction report

Audit snapshot: 2026-12-04. This report reflects the current Arrows repository and executed checks. It does not claim production readiness.

## Before and after

The prior audit counted 650 master-prompt bullets, 83 API operations, 40 admin operations, 21 shared-contract operations and 37 Mongoose models. Those values are historical: the prior traceability rows reuse generic evidence and their category totals were not independently reproducible from the source. Current static counts are 93 registered API operations, 43 admin operations, 43 operations in the shared admin contract, 41 model exports and 96 Markdown files in `docs/backend-explorer/`.

The prior report identified client-trusted progression, unrestricted legacy admin permissions, missing achievement claims, missing giveaway UI and missing analytics consent. Source review confirms these have been addressed in the current tree: gameplay eligibility uses `VerifiedProgress`; legacy HMAC access requires explicit configured permissions; achievement claims are server checked and ledger credited; giveaways are available in the player UI; analytics events use an allowlist and account consent. Unit or type checks do not prove database transaction behavior, live provider behavior or production security.

## Implemented in this correction

- Separated client-reported progress from verified campaign progression; gameplay completion batches are bounded to 20 events, validate generated puzzle identity/evidence and return per-event outcomes.
- Added wallet revision compare-and-set, idempotency and authoritative balance responses. Legacy coin claims remain reviewable; migrations have a dry-run default and test-database apply guard.
- Added per-account offline completion batching, jittered bounded retries, retry recovery after partial batches and queue preservation across logout. Successful account deletion clears that account’s local queues.
- Completed email-session handling and browser session-cookie flow; admin service keys require explicit permission scopes, HMAC signing and nonce replay protection.
- Added AdMob reward reconciliation, purchase retry and refund handling changes, achievement claim, giveaway lifecycle and player participation/claim, analytics consent/allowlist, configuration drafts and version checks.
- Added a giveaway screen, history, sign-in routing and wallet refresh after reward claims; added a confirmed account deletion action to Profile.
- Expanded versioned admin contract artifacts to 43 operations and regenerated the manifest. Contract check passes.

## Verification evidence

| Check | Result |
|---|---|
| `npm.cmd run lint` | PASS, TypeScript no-emit after the latest client changes. |
| Server TypeScript `tsc --noEmit` | PASS after the latest backend changes. |
| Root and server unit suites | 30 distinct tests passed, 0 failed. Node 26 needed a temporary test-only `os.userInfo` preload; it was removed after execution. |
| `npm.cmd run test:security` | 2 passed, 0 failed (also included in server unit suite). |
| `npm.cmd run test:integration` | 1 skipped because `ARROWS_TEST_MONGODB_URI` is not configured. |
| `npm.cmd run contract:test` | PASS, 43 operations, 7 artifacts; manifest SHA-256 `06fea334945c72d6ba2faca76681eaa65aefa10c8ac78c945cb4d4e1577771ed`. |
| Frontend production bundle to `.codex-verify-client` | PASS; Vite transformed 1,754 modules. Main JS chunk 563.15 kB minified and triggers the 500 kB warning. |
| Default `dist` frontend build | BLOCKED by `EPERM` when Vite tried to clear the ignored output directory. |
| Backend emitted build | PASS to `.codex-verify-server`; the default ignored `server/dist` output returned `EPERM`. |
| Android APK | NOT BUILT. Android SDK tools and configured SDK directories are absent. |

## Remaining limitations

- Transaction, concurrency and account lifecycle integration tests require an isolated MongoDB replica set. No integration database was configured or modified.
- Resend, Google Play/RTDN and AdMob credentials and live callbacks were not available for provider verification.
- Android SDK/Gradle native compilation and APK generation were not possible in this environment. No APK is represented as current.
- The external KenoraTech admin portal was not inspected or changed. It must migrate to contract v1.1.0 and scoped credentials separately.
- API response schemas remain generic for several endpoints, and the server still places significant controller/service work in route modules rather than separating every feature into route/controller/service/repository files.
- Durable workers currently cover Play fulfillment, voided-purchase polling and giveaway lifecycle. Broader retention/session cleanup and reconciliation jobs remain incomplete.
- The historical 650-row matrix is not presented as a verified current status distribution. Its generic repeated evidence needs requirement-by-requirement reconciliation before totals can be trusted.

## Required migration and release steps

Run `npm --prefix server run db:migrate-backend-v2` first in dry-run mode, inspect the proposed changes, then apply only against a dedicated test database whose name includes a `test` segment. Review any required unique-index conflict before a production migration plan is approved. Configure scoped admin credentials, MongoDB replica-set transactions and provider credentials on staging; run integration/provider smoke checks; install the Android SDK and build/test a debug APK before release review.
