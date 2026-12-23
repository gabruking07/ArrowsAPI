# External configuration blockers

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

These are activation or live-verification requirements. The audit does not print or copy secret values.

| Integration | Source requirement | Current audit status | What deployment/admin must confirm |
|---|---|---|---|
| Resend OTP | RESEND_API_KEY and EMAIL_OTP_FROM | Implemented path; delivery not tested. | Verified sender/domain, API key, email deliverability and rate behavior. |
| Google Play Billing | Package name and service account JSON (environment or encrypted admin setting) | Implemented verification path; provider call not tested. | Play Console products match IDs, service account has Developer API permissions, app package/signing correct. |
| Google Play RTDN | GOOGLE_PUBSUB_PUSH_AUDIENCE and GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL | Route exists; push not tested. | Pub/Sub push OIDC audience and service identity exactly match backend config. |
| AdMob SSV | Reward unit configuration and AdMob callback URL | Signature verifier tested with generated keys; real provider not tested. | AdMob rewarded unit callback points to HTTPS /api/v1/ad-rewards/ssv and unit id matches public config. |
| Game client API | VITE_ARROWS_API_URL | Client build accepts configured URL; route used in source. | Release build points to deployed HTTPS API origin. |
| Admin portal | ADMIN_SERVICE_KEYS or ADMIN_SERVICE_SECRET plus ADMIN_SERVICE_LEGACY_PERMISSIONS when using legacy key | Backend contract v1.1.0 check passes with 43 operations; portal repo excluded. | Adopt the current contract and prefer per-key scopes; confirm payload/response compatibility in the external portal. |
| MongoDB | MONGODB_URI; replica set for transactions | Source typechecks; no DB connection attempted. | Production database is dedicated arrows_prod; integration URI is isolated and transaction-capable. |
| Android build | ANDROID_HOME/SDK and JDK/Gradle environment | BLOCKED locally because SDK path is absent. | Install supported SDK components and run assembleDebug/assembleRelease. |

No integration was represented as live or successful based only on source code.

~~~mermaid
flowchart TD
Source[Integration code] --> Config{Required deployment config?}
Config -->|missing or unverified| Blocked[Do not claim live integration]
Config -->|supplied| Provider[Provider-side setup]
Provider --> Smoke[Isolated smoke/integration verification]
Smoke --> Enabled[Report verified activation]
~~~
