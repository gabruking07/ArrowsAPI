# Environment requirements

Names and purposes only. No credential values are copied. Validation is in server/src/config/env.ts; safe placeholders are in secret/server/.env.example and secret/frontend/.env.example.

See [Arrows environment setup](ENVIRONMENT_SETUP_GUIDE.md) for the Render values and the [Render Free deployment guide](../render-free-deployment.md) for the rollout sequence.

| Variable | Required in code | Purpose | Notes |
|---|---|---|---|
| NODE_ENV | Defaults to development | Runtime mode | Set to `production` on Render. |
| PORT | No; defaults 4100 | HTTP listener | Positive integer. |
| ARROWS_DATA_NAMESPACE | Defaults from runtime mode | Firestore data namespace | Production uses `arrowsData/production` with `schemaVersion` set to integer `1` after data verification. |
| FIREBASE_PROJECT_ID | Defaults to kenoratech-gaming | Firebase project | Use an isolated demo project for emulator tests. |
| GOOGLE_APPLICATION_CREDENTIALS | Required for the Render service account file setup | Firebase Admin credentials | Set to the path of the Render Secret File. |
| PLAYER_TOKEN_PEPPER | Yes, 32+ chars | HMAC-hash player bearer and Play tokens | Rotation invalidates old hashes; coordinate rotation. |
| CONFIG_ENCRYPTION_KEY | Yes, 32+ chars | Encrypt dashboard-managed Play credential JSON | Keep stable; rotation requires re-encrypting stored values. |
| ADMIN_SERVICE_SECRET | Optional compatibility | Legacy HMAC key | Also requires explicit permission names in ADMIN_SERVICE_LEGACY_PERMISSIONS; prefer scoped keys. |
| ADMIN_SERVICE_LEGACY_PERMISSIONS | Optional for legacy key | Comma-separated legacy permission allowlist | Each permission is validated at startup; empty means legacy key can access no admin route. |
| ADMIN_SERVICE_KEYS | Optional when scoped keys are configured | JSON map of HMAC keys and permission arrays | Each secret 32+ chars; key ids and permissions validated. |
| GOOGLE_PLAY_PACKAGE_NAME | Defaults to com.arrowslogicescape.game | Android package | Must match the published app. |
| ARROWS_PLAY_GAMES_SIGN_IN | Required for the planned production login | Enable Play Games | Requires the Play Games server OAuth credentials and Firebase Android app ID. |
| ARROWS_EMAIL_SIGN_IN_ENABLED | Defaults to false | Email-only login | Legacy recovery still uses a verified Play Games profile and an email code. |
| ARROWS_PAID_PURCHASES_ENABLED | Defaults to false | Allow new paid purchases | The receipt verification and restoration routes remain available. |
| GOOGLE_PLAY_SERVICE_ACCOUNT_JSON | Optional | Play Developer API | Or configure through encrypted admin setting. |
| GOOGLE_PUBSUB_PUSH_AUDIENCE | Optional schema field; needed for authenticated RTDN | OIDC audience | Not shown in current safe server example. |
| GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL | Optional schema field; needed for authenticated RTDN | Authorized push identity | Not shown in current safe server example. |
| RESEND_API_KEY | Optional schema field; needed for OTP delivery | Resend API key | Must not be exposed to client. |
| EMAIL_OTP_FROM | Optional schema field; needed for OTP delivery | Verified sender | Must match provider sender verification. |
| PLAYER_TOKEN_TTL_DAYS | No; defaults 365 | Session maximum lifetime | Valid range 1..3650. |
| CORS_ORIGINS | No; defaults empty | Browser origin allowlist | Capacitor localhost origins are built in. |
| VITE_ARROWS_API_URL | Build-time client variable | Public API base URL | Set to deployed HTTPS origin for cloud features. |
| FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST | Integration tests | Temporary local Firebase services | Set automatically by Firebase emulators. Production rejects emulator hosts. |

~~~mermaid
flowchart LR
EnvFile[Secret deployment environment] --> Zod[server/src/config/env.ts validation]
Zod --> API[Backend starts or fails]
FrontendEnv[VITE_ARROWS_API_URL] --> Build[Vite build embeds public base URL]
TestEnv[Local Firebase emulators] --> Integration[Test suite]
~~~
