# Arrows Data Collection Inventory

Prepared 2027-01-01 from the client, server, release manifest report, shared privacy content and active server schemas. Verify against the final release and provider dashboards before completing Play Console declarations.

| Category | Collection / processing | Purpose | Location and retention | Optional / control |
|---|---|---|---|---|
| Game progress and settings | Puzzle completion, preferences, coins, hints, streaks, inventory and queued sync data | Gameplay and cross-device save | Primarily on device; selected account data is sent to the Arrows API/MongoDB when synced. Local deletion follows app-data removal; account deletion clears local player data and starts server deletion. Some economy/purchase records have no automatic expiry. | Local play is available; cloud sync requires sign-in. |
| Account identifiers | Email when using email sign-in/recovery; generated player ID; Play Games profile ID; display name and active session data | Authentication, restore, account and sync | Arrows API/MongoDB; session credentials stored in Android Keystore-backed AES-GCM storage on Android. Deleted-account minimal markers may remain. | Cloud/account features are optional; account deletion in app or hosted page. |
| Gameplay analytics | Completion event ID, event type, timestamp and game mode; no free-form properties accepted | Optional aggregate gameplay reporting | Local pending queue and MongoDB; server TTL is 90 days. Revoking consent deletes events. | Off unless enabled in Settings; can be disabled in Settings. |
| Advertising | Ad requests, ad interaction and diagnostics; SDK may process advertising/device identifiers | Serve, measure and protect AdMob ads | Google AdMob/Google services according to Google settings and policies. Local app does not maintain an ad identifier database. | Ads removed by entitlement; UMP controls regional consent. Rewarded placements are optional/user initiated. |
| Purchase and financial-related records | Product ID, order reference, purchase token used for server verification, entitlement and reconciliation state | Verify/restore purchases and prevent fraud | Google Play handles payment details. Arrows service stores purchase verification and economy records; no automatic expiry is currently described for some records. | Purchases are optional. Google Play purchase controls and in-game restore/deletion controls apply. |
| Reward/security records | Gameplay validation events, reward claims, ad reward session and verification information | Grant earned value and prevent replay/fraud | Arrows API/MongoDB; retention varies and some economy/security records do not expire automatically. | Created by gameplay/reward use; account deletion limitations are disclosed in policy. |
| Diagnostics/support | App version, Android version, device model shown in an optional user-reviewed support email draft; HTTP request ID, route, status, duration in server logs | Support and service reliability | Diagnostics are not sent until the player sends the email draft. Server operational logs are retained by deployment/logging configuration; exact provider retention must be confirmed. | Player chooses to send draft and whether to include player ID. |
| Notifications | Local reminder schedule/preferences; no push-token path found in the inspected app | Remind player about game activity | Device/local notification plugin and Android OS. | User can manage notification permission/settings. |

## Data Safety declaration review

- Review personal information: email, user IDs and account identifiers.
- Review app activity: gameplay progress and optional analytics; rewards and purchase interactions.
- Review device or other IDs: AdMob/Google SDK processing, including `AD_ID` permission in the merged manifest.
- Review diagnostics: AdMob diagnostics and any enabled platform reporting. No separate Firebase analytics/crash SDK appears in the inspected client dependencies.
- Explain Google, Resend, MongoDB and hosting provider processing based on the exact Play Console definitions of collection and sharing.
- Declare encryption in transit only after confirming production endpoint configuration; the API requires HTTPS in production.
- Declare deletion controls and retention accurately, including the disclosed long-lived economy/purchase records.
- Complete the ads, target audience, account deletion URL, privacy URL and app access sections in Play Console.

This inventory is an implementation-derived checklist, not a completed Google declaration. Google Play's current form and the actual provider dashboard settings remain authoritative.
