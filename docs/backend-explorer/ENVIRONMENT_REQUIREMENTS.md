# Environment requirements

Names and purposes only. No credential values are copied. Validation is in server/src/config/env.ts; safe placeholders are in secret/server/.env.example and secret/frontend/.env.example.

| Variable | Required in code | Purpose | Notes |
|---|---|---|---|
| NODE_ENV | No; defaults development | Runtime mode | Production requires URI database name arrows_prod. |
| PORT | No; defaults 4100 | HTTP listener | Positive integer. |
| MONGODB_URI | Yes | Mongo connection | Use replica set for multi-document transactions; keep test URI isolated. |
| PLAYER_TOKEN_PEPPER | Yes, 32+ chars | HMAC-hash player bearer and Play tokens | Rotation invalidates old hashes; coordinate rotation. |
| CONFIG_ENCRYPTION_KEY | Yes, 32+ chars | Encrypt dashboard-managed Play credential JSON | Keep stable; rotation requires re-encrypting stored values. |
| ADMIN_SERVICE_SECRET | Optional compatibility | Legacy HMAC key | Also requires explicit permission names in ADMIN_SERVICE_LEGACY_PERMISSIONS; prefer scoped keys. |
| ADMIN_SERVICE_LEGACY_PERMISSIONS | Optional for legacy key | Comma-separated legacy permission allowlist | Each permission is validated at startup; empty means legacy key can access no admin route. |
| ADMIN_SERVICE_KEYS | Optional when scoped keys are configured | JSON map of HMAC keys and permission arrays | Each secret 32+ chars; key ids and permissions validated. |
| GOOGLE_PLAY_PACKAGE_NAME | No; defaults com.arrows.puzzle | Android package | Must match published app. |
| GOOGLE_PLAY_SERVICE_ACCOUNT_JSON | Optional | Play Developer API | Or configure through encrypted admin setting. |
| GOOGLE_PUBSUB_PUSH_AUDIENCE | Optional schema field; needed for authenticated RTDN | OIDC audience | Not shown in current safe server example. |
| GOOGLE_PUBSUB_SERVICE_ACCOUNT_EMAIL | Optional schema field; needed for authenticated RTDN | Authorized push identity | Not shown in current safe server example. |
| RESEND_API_KEY | Optional schema field; needed for OTP delivery | Resend API key | Must not be exposed to client. |
| EMAIL_OTP_FROM | Optional schema field; needed for OTP delivery | Verified sender | Must match provider sender verification. |
| PLAYER_TOKEN_TTL_DAYS | No; defaults 365 | Session maximum lifetime | Valid range 1..3650. |
| CORS_ORIGINS | No; defaults empty | Browser origin allowlist | Capacitor localhost origins are built in. |
| VITE_ARROWS_API_URL | Build-time client variable | Public API base URL | Set to deployed HTTPS origin for cloud features. |
| ARROWS_TEST_MONGODB_URI | Test-only optional | Dedicated integration DB | Not a production URI; test drops only its random arrows_test_* database. |

~~~mermaid
flowchart LR
EnvFile[Secret deployment environment] --> Zod[server/src/config/env.ts validation]
Zod --> API[Backend starts or fails]
FrontendEnv[VITE_ARROWS_API_URL] --> Build[Vite build embeds public base URL]
TestEnv[ARROWS_TEST_MONGODB_URI] -->|isolated only| Integration[Test suite]
~~~
