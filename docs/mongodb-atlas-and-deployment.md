# Arrows API and MongoDB Atlas setup

The API is an independent service under `server/`. It connects only to the Arrows database; it does not use or share the KenoraTech Admin database. The Android app talks to the API over HTTPS and never receives a MongoDB URI or server secret.

## Atlas

1. Create an Atlas project/cluster for Arrows and a database such as `arrows_prod`.
2. Configure a database user with `readWrite` access only to `arrows_prod`.
3. Add the API host's outbound IPs to Atlas Network Access. Keep the list as narrow as the hosting platform permits.
4. Use an Atlas deployment that supports multi-document transactions. Economy purchases, rewards, migration and audited adjustments rely on transactions.
5. Copy the driver connection URI and set its database path to `arrows_prod`. Percent-encode reserved characters in the database password.

Never put the URI or credentials in the root Vite environment, Android project, APK, or source control. For local API work, put the secrets in the ignored `server/secret/arrows.env` file. For Render, set them in the service's private environment configuration.

## API environment

Set these values in the API environment:

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Arrows Atlas URI ending in `/arrows_prod` with retryable writes enabled. |
| `PLAYER_TOKEN_PEPPER` | Random secret of at least 32 characters used to HMAC player credentials and recovery codes before storage. |
| `CONFIG_ENCRYPTION_KEY` | Independent random secret of at least 32 characters for encrypting dashboard-managed billing credentials in MongoDB. Keep it stable and back it up securely; changing it makes saved credentials unreadable. |
| `ADMIN_SERVICE_KEYS` | JSON map of scoped KenoraTech Admin service keys. Generate a key with `npm run bootstrap:admin-key` in `server/`. |
| `GOOGLE_PLAY_PACKAGE_NAME` | Keep `com.arrows.puzzle`. |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Private service-account JSON with Google Play Developer API access for purchase verification, acknowledgement and consumption. |
| `RESEND_API_KEY` | Secret Resend API key used by the API to send email login codes. |
| `EMAIL_OTP_FROM` | Sender address at a verified Resend domain. |
| `SMS_GATEWAY_URL` | HTTPS endpoint for the SMS adapter. It receives JSON `{ "to", "from", "message" }`. |
| `SMS_GATEWAY_API_KEY` | Bearer credential for the SMS adapter; keep it server-side. |
| `SMS_GATEWAY_SENDER_ID` | Sender ID passed to the SMS adapter. |
| `CORS_ORIGINS` | Comma-separated trusted browser origins, including `https://admin.kenoratech.com` when the portal calls from a browser. |
| `PLAYER_TOKEN_TTL_DAYS` | Optional guest/session credential lifetime; defaults to 365 days. |

Use the same scoped service key in the API secret store and in the KenoraTech Admin server secret store. Do not put it in portal JavaScript. The generated output is one JSON object suitable for an `ADMIN_SERVICE_KEYS` secret. Each key has its own permissions list.

## Catalog and deploy

From `server/`, run:

```sh
npm install
npm run build
npm run seed:catalog
npm start
```

`seed:catalog` idempotently creates the Arrows cosmetic catalog, coin package catalog, and seven daily reward tiers. It does not create players or sample production data. Atlas must be configured before the seed runs. The API creates the database indexes from its Mongoose schemas. Monitor the first production index build before enabling player traffic.

The repository's Render service definition builds and runs this API independently. Render must terminate TLS and forward HTTPS information; production API routes reject non-HTTPS requests. Set `VITE_ARROWS_API_URL` to the deployed HTTPS API origin before building the app. An empty value intentionally keeps the client offline-only.

Google Play purchase verification stays disabled until the service-account JSON and Play Console products are configured. A KenoraTech Admin Super Admin can manage the package name and service-account JSON in the central Settings page; the Arrows API encrypts the JSON in its database using `CONFIG_ENCRYPTION_KEY` and never returns the private key. Keep that key stable. Environment values remain available as defaults until a dashboard value overrides or disables them. Without valid credentials, the API refuses to grant paid coins or Remove Ads entitlements. Purchase tokens are sent to Google Play from the API, stored only as keyed hashes, and never returned in admin responses.

Player sign-in is owned by the Arrows API. Email OTP uses Resend. Phone OTP uses the configured SMS adapter: the API sends a `POST` request with a Bearer API key and JSON `{ "to": "+...", "from": "...", "message": "..." }`. Configure an adapter endpoint that accepts this contract and forwards the message to your SMS provider. OTPs are generated and verified by Arrows; the app never receives the SMS provider key.

## Verification

Run the unit suite with `npm test` in `server/`. The database-backed API integration test runs only when `ARROWS_TEST_MONGODB_URI` points to a dedicated replica-set test deployment. It creates a random `arrows_test_*` database, tests guest creation, idempotent migration and sync retries, daily rewards and admin player reads, then drops only that test database. Do not point this variable at the production database.

The real Google Play Publisher API path requires the production service account and a real Play purchase token; those external credentials are not present in this workspace.
