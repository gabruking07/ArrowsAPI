# Android and cloud synchronization

The Android game keeps local state as the offline cache. Cloud sync is enabled by the existing Cloud Sync setting and activates only when `VITE_ARROWS_API_URL` is configured.

## Identity and recovery

On first successful connection the API creates a random server-side player ID and zero-balance wallet. The app creates a 256-bit random bearer credential. Android stores that credential encrypted with an AES-GCM key held by Android Keystore through `SecureCredentialPlugin`; the APK contains no server, Atlas or admin secret. The credential is not derived from an Android ID.

Players may create a one-time recovery code in Profile and use it on another device. The API stores only a keyed hash of the code and can attach multiple device sessions to the same linked player. The code grants account access, so the UI advises players to store it privately. There is no email or Google-account identity provider configured in this repository.

## Sync behavior

The app registers on startup, batches progress changes for about 900 ms, retries the latest queued snapshot, and retries after network recovery, app resume and view visibility. Failed uploads remain in local storage; automatic retry uses exponential backoff capped at five minutes. Successful sync acknowledgements clear only the pending event, not game data.

Progress conflict handling keeps the highest unlocked level, counters and stars, the lowest best-move count per level, the union of completed dates and cosmetics, and the latest timestamped settings. Server progress is explicitly labeled `client_reported_unverified`; these fields do not award coins. Verified server-owned cosmetics and entitlements are merged into the local cache.

The current game does not upload client coin balances. Campaign and ad rewards can still be earned and spent offline. The remote wallet receives only server-authorized operations such as verified Play purchases, daily login claims, redeem rewards and audited administrator adjustments. Offline cosmetic claims are recorded for review; when online, a cosmetic purchase uses the server catalog and wallet. A timed-out cloud purchase is retried with the same saved idempotency key.

Daily login rewards are calculated from server UTC date and configured `daily_rewards`; the reward claim and wallet transaction are atomic and unique per player/day. A local-only claim remains possible while disconnected and stays local.

## Triggers and recovery

Sync runs on initial registration, any saved progress or setting change, after the app returns to the foreground, after network connectivity returns, and after a remote daily reward or cosmetic operation. The client sends snapshots rather than a request per arrow movement. On network failure, the game continues from local state and keeps its pending snapshot for retry.

Existing Play purchases are restored with the installed billing flow. A paid reward is displayed only after the API verifies the token with the Google Play Developer API; an offline pending Play transaction is retried when connectivity returns.

For endpoint request and response formats, see the generated API at `/api/v1/openapi.json` and the backend section of the root README.
