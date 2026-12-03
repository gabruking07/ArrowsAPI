> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [ENVIRONMENT_SETUP_GUIDE](ENVIRONMENT_SETUP_GUIDE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Environment configuration

server/src/config/env.ts validates API runtime settings with Zod. Names and roles are listed here; values are intentionally omitted.

| Variable | Role |
| --- | --- |
| NODE_ENV | development, test, or production mode |
| PORT | HTTP listener port |
| MONGODB_URI | Required MongoDB connection URI; production selects arrows_prod |
| PLAYER_TOKEN_PEPPER | Required key for hashing player bearer credentials and OTP values |
| CONFIG_ENCRYPTION_KEY | Required encryption key material for stored configuration secrets |
| ADMIN_SERVICE_SECRET | Optional legacy admin signing secret |
| ADMIN_SERVICE_KEYS | Optional JSON map of scoped admin signing keys and permissions |
| GOOGLE_PLAY_PACKAGE_NAME | Google Play package identifier, with source default |
| GOOGLE_PLAY_SERVICE_ACCOUNT_JSON | Optional service account JSON for Publisher API access |
| RESEND_API_KEY | Email provider credential |
| EMAIL_OTP_FROM | Email sender identity |
| PLAYER_TOKEN_TTL_DAYS | Player session lifetime setting |
| CORS_ORIGINS | Comma-separated configured browser origins |
| ARROWS_ENV_FILE | Optional dotenv file path override |

Admin scoped keys require valid IDs, secret length, and permission names. Email OTP is reported configured only when its provider key and sender are both present. Billing configuration can also be supplied in system_settings; a present disabled database record masks environment fallback. No secret values are copied into this documentation.
