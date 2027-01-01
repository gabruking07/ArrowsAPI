# Arrows Privacy, Security and AdMob Audit

Audit baseline: 2027-01-01. Scope inspected before this audit's implementation changes: Android source manifest and Gradle setup; Capacitor client dependencies and build scripts; ad service and ad call sites; in-app privacy/settings screens; shared and hosted privacy policy; local storage and cloud request paths; analytics endpoints and MongoDB schema; account, purchase and rewarded-ad server routes; and the generated release manifest report.

## Existing implementation and findings

### Data and service inventory

- Local-first game state (progress, settings, reward queues and cached cloud data) is kept in the Capacitor storage repository backed by web storage. Account credentials use the Android `SecureCredential` plugin backed by AES-GCM and Android Keystore on Android; some session/player markers and non-secret queued data remain in web storage.
- Authenticated cloud features send account identity, progress/sync events, gameplay completions, rewards, inventory, purchase validation and related state to the Arrows API over HTTPS in production. Play Games auth codes are exchanged server-side with Google; email verification codes are sent by Resend. The service uses MongoDB for account and game records and Render for hosting as described in the policy.
- Optional gameplay analytics are opt-in, limited to completion event/mode, require account consent on the server, and expire after 90 days. Revoking consent deletes stored events.
- Google Play Billing handles payment details. The game server validates purchase tokens with Google and stores purchase/reconciliation data. Rewarded ads can use AdMob server-side verification.
- AdMob may process advertising identifiers, ad interactions and diagnostics. The merged release manifest includes `AD_ID` and Android Privacy Sandbox ad permissions from dependencies.
- The source manifest declares Internet, billing, vibration; dependencies add network state, boot/notification/wake and foreground service permissions. Exact alarm access is explicitly removed. Notification permission is associated with local reminders; verify Play Console permission declarations against the merged release manifest and actual notification behavior.

### Ads, consent and privacy UI

- The app uses `@capacitor-community/admob` 8.5.1, with banner, interstitial, app-open, rewarded and rewarded-interstitial placements. The configured AdMob application ID and production ad-unit IDs are present. Android debug builds select Google's test unit IDs; release/bundle builds select production IDs.
- Ads are hidden while a remove-ads entitlement restore is pending and when the entitlement is active. Interstitials are rate-limited to every third campaign advance, app-open ads have a cooldown, and rewarded ads are user initiated. Banner height is surfaced to the layout to avoid covering content.
- UMP consent information is requested before AdMob initialization, and a privacy-options action is available in Settings when UMP reports it is required.
- **Issue found:** UMP lookup/form errors are swallowed and AdMob initializes anyway. This can permit ad requests without a resolved consent state. Fix: stop ad initialization on UMP errors while leaving the game usable and permit a later retry.
- An in-app privacy page is linked from About/Settings and the hosted `/privacy-policy` page and account deletion page are linked when an API base URL is configured. The hosted policy is the fuller notice; the local summary is shorter. The policy describes data classes, providers, advertising, retention, deletion and contact details. Its retention language notes some economy/purchase/security records have no automatic expiry.
- The UMP form itself is configured through the AdMob/UMP account, not by client code alone. Confirm the published privacy message, applicable regions and privacy options in AdMob before release.

### Security and backend

- Production API routes enforce HTTPS, apply global and route-specific rate limits, and player routes use `requirePlayer`. Analytics requests use strict Zod schemas, opt-in checks, bounded batches and fixed event properties. Purchase and rewarded value flows are server-verified.
- Client/server synchronization uses bounded requests and queues pending changes locally. Server-side authoritative paths exist for protected rewards, purchases and economy operations; client state must not be treated as authoritative in Data Safety disclosures.
- API request logs include request ID, method, route, status and duration rather than request bodies. Existing logs still contain operational metadata and should be reviewed under the service's retention practices.
- No obvious credentials were found in the inspected app configuration. Release signing and Play Games IDs are injected through environment variables; missing release signing configuration blocks release artifact generation.

## Change log

No source changes were made before this baseline was written. Implementation changes and validation results will be recorded below.

## Google Play Data Safety working checklist

Confirm the final declaration in Play Console against the final release build and provider configuration. Based on inspected code, review these categories:

- Personal info: email address (email sign-in/recovery); user IDs and account identifiers (cloud account and Play Games linkage).
- App activity: gameplay interactions/progress and optional gameplay analytics; purchase/reward interactions.
- App info and performance: AdMob may collect diagnostics; confirm whether any crash/diagnostic provider is enabled in the final build.
- Device or other IDs: advertising ID and identifiers processed by Google Play Games/AdMob as applicable. Confirm SDK/provider disclosures and current Play Console form taxonomy.
- Financial info: Google Play processes payment details; the app receives purchase product/order/token verification data. Declare based on the Play Console distinction between developer collection and third-party processing, and verify current definitions.
- Sharing: Google (Play Games, Play Billing and AdMob), Resend (verification email), MongoDB/Render (cloud service providers). Determine each disclosure's exact “shared” status under current Play definitions and contracts.
- Encryption in transit: production API requires HTTPS; provider traffic uses the providers' SDK/service connections. Confirm all production endpoints and any exception before declaring.
- Deletion: account deletion is available in the app and through the hosted deletion page; note retained records described by the policy and confirm their actual deletion/retention in production.
- Analytics are optional and opt-in. Ad consent is governed separately by UMP and regional settings.

## Remaining manual release checks

- Confirm AdMob app/ad-unit ownership and production state, UMP message setup, privacy options message and test-device configuration in AdMob.
- Confirm Play Console Data Safety, ads declaration, target audience/age rating, app access, account deletion URL, privacy-policy URL, notification permission declarations, and Play Games OAuth/project links.
- Confirm the active production API and hosted policy URLs, support mailbox, MongoDB/Render/Resend configuration and retention/deletion operations.
- Build and test the exact signed AAB using the intended upload keystore and validate on a device with the actual Play Games tester account. Publication and Google review timing are controlled by Play Console/Google and cannot be guaranteed by a local code change.

## Verification update

- TypeScript lint passed and all 32 existing unit tests passed after the UMP change.
- Production client build passed after explicit approval to regenerate the legal source archive. Vite emitted a large-chunk warning for the 626 kB minified main bundle.
- No new signed Android release AAB or on-device consent/ad verification was produced. A prior AAB exists but predates this source change.
