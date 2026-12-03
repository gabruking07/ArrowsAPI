# Arrows Admin integration, API v1

## Canonical bundle

The canonical, portable definition is [shared/contracts/admin/v1](../../shared/contracts/admin/v1/). It contains the OpenAPI document, public request/response schemas, TypeScript types, permission and capability manifests, a synthetic signing vector, and a SHA-256 manifest. Run `npm run contract:export` after changing these public files and `npm run contract:test` to verify the manifest and signing vector. Copy this directory into the KenoraTech Admin repository as a versioned dependency; do not duplicate endpoint or permission definitions by hand.

The bundle defines only routes currently implemented by the Arrows API. `capabilities.json` marks incomplete and unavailable surfaces explicitly. No production credentials are included. The only key in the bundle is a fixed synthetic test key that must never be deployed.

## Service request signing

The Arrows API owns the signing protocol. This contract preserves the currently deployed `kt-admin-hmac-v1` canonicalization:

1. Serialize a JSON request body with the same compact JSON serialization sent on the wire. For GET/HEAD or an absent body, use the empty string.
2. Compute lowercase hexadecimal SHA-256 over the UTF-8 body string.
3. Join these UTF-8 fields with one LF (`\n`), without a trailing newline:

   ```text
   keyId
   timestamp
   nonce
   HTTP_METHOD
   originalUrl
   adminId
   permission
   arrows
   bodySha256
   ```

   `originalUrl` is the exact API request path including `/api/v1/admin` and the raw query string in its transmitted order. It is not an absolute URL. The method is uppercase.
4. Compute HMAC-SHA256 over the canonical bytes using the scoped service-key secret. Send the lowercase 64-character hexadecimal result.

Required headers:

| Header | Rule |
| --- | --- |
| `X-Kt-Key-Id` | Configured key ID, 1–80 characters. |
| `X-Kt-Timestamp` | Unix time in milliseconds as decimal text; server accepts at most 60 seconds of clock skew. |
| `X-Kt-Nonce` | Fresh random base64url nonce, 16–120 characters. Reuse is rejected. |
| `X-Kt-Admin` | Authenticated central Admin identity, 1–120 allowed characters. |
| `X-Kt-Permission` | Exact permission assigned to the operation in the contract. |
| `X-Kt-App` | Literal `arrows`. |
| `X-Kt-Signature` | Lowercase HMAC-SHA256 hex digest. |
| `X-Request-Id` | Optional correlation value; it is not part of the signed canonical string. |

The server validates the scoped key, exact route permission, timestamp, one-time nonce, application scope, body hash, and signature. Signature equality is timing-safe. Every retry must create a new timestamp, nonce, and signature. For coin adjustments, retry with the same body `idempotencyKey`; changing the key creates a new ledger operation.

### Synthetic test vector

`signing-test-vectors.json` contains a fixed request, body hash, canonical byte string, and expected signature. It is suitable for contract tests only. It is not a credential for any environment.

## Pagination, errors and retries

List operations use one-based `page` and `limit`. Most routes default to page 1, limit 25, and cap limit at 100. Cosmetics defaults to 50. Player search accepts `q` (up to 64 characters), `status` (`active` or `suspended`), and `accountType=linked`. Unknown/non-numeric page values fall back to the defaults in the current server implementation.

Errors use `{ "error": { "code": "...", "message": "..." } }`. Typical statuses are 400 for validation, 401 for invalid signed service authorization, 403 for a denied service permission, 404 for a missing record/route, 409 for replay or idempotency conflict, and 429 for rate limiting. Do not retry a request using a consumed nonce.

Coin adjustment requires a reason and an idempotency key. Player status, inventory grants/reviews, and migration reviews require a reason. Current cosmetic, redeem-code, configuration, and billing-setting mutations do not accept a reason/idempotency key; see `capabilities.json` and the final report for this contract gap.

## Sensitive data

Never expose service secrets, OTPs, credential hashes, raw Play purchase tokens, Atlas credentials, or private service-account JSON. Purchase and player detail responses omit stored credential/token hashes. Billing settings are write-only; GET responses return configuration status, not private credential contents.

## Compatibility policy

The API route prefix, key ID handling, timestamp window, one-time nonce check, canonicalization, body hashing, app scope, administrator attribution, permission enforcement, and constant-time comparison are part of v1. Do not silently change them. Add a backward-compatible v2 or an explicitly versioned operation if the signing protocol needs to change. `manifest.json` identifies the exact public-file checksums.
