> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [EXTERNAL_PROVIDER_SETUP](EXTERNAL_PROVIDER_SETUP.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# External integrations

The repository integrates MongoDB, Resend, Google Play, and Android/Capacitor SDKs. Integration status depends on runtime configuration and platform availability.

| Integration | Caller | Purpose |
| --- | --- | --- |
| MongoDB | Mongoose API | Player, wallet, inventory, purchase, config, and operational records |
| Resend | players/routes.ts | Deliver email sign-in and link OTP messages |
| Google Play Publisher API | billing/google-play.ts | Verify, consume, and acknowledge purchases |
| Google Play Billing plugin | src/game/purchases.ts | Native purchase UX and transaction tokens |
| Google Mobile Ads / UMP | src/game/admob.ts | Consent, banner, interstitial, app-open, and rewarded ad presentation |
| Capacitor SecureCredential | cloud.ts and Android plugin | Store bearer and verified remove-ads cache on Android |

The server Google Play client uses the androidpublisher scope and the configured package name and service account. Billing settings can be stored dynamically; the service account JSON is encrypted before persistence. The server does not call AdMob to verify views or grant ad rewards. There is no active analytics ingestion endpoint despite an AnalyticsEvent model.

See IN_APP_PURCHASE_FLOW.md, AD_REMOVAL_FLOW.md, EMAIL_SERVICE_FLOW.md, and ANDROID_NATIVE_INTEGRATIONS.md.
