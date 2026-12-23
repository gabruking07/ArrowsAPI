# Android and cloud synchronization

The Android game keeps local state as the offline cache. Cloud sync is enabled by the existing Cloud Sync setting and activates only when `VITE_ARROWS_API_URL` is configured.

## Identity and sign-in

When a player creates a Play Games-linked Arrows account, the API creates a server-side player ID and zero-balance wallet. The API issues a session credential. Android stores it using `SecureCredentialPlugin` and Android Keystore.

Players use the same linked Play Games profile to open their Arrows save on another device. A player recovering an older account first verifies Play Games, then confirms ownership of the old email address with a six-digit code. A successful sign-in returns the server save and wallet. [Player authentication](player-authentication.md)

## Sync behavior

The app registers on startup, batches progress changes for about 900 ms, retries the latest queued snapshot, and retries after network recovery, app resume and view visibility. Failed uploads remain in local storage; automatic retry uses exponential backoff capped at five minutes. Successful sync acknowledgements clear only the pending event, not game data.

Progress conflict handling keeps the highest unlocked level, counters and stars, the lowest best-move count per level, the union of completed dates and cosmetics, and the latest timestamped settings. Server progress is explicitly labeled `client_reported_unverified`; these fields do not award coins. Verified server-owned cosmetics and entitlements are merged into the local cache.

The current game does not upload client coin balances. Campaign and ad rewards can still be earned and spent offline. The remote wallet receives only server-authorized operations such as verified Play purchases, daily login claims, redeem rewards and audited administrator adjustments. Offline cosmetic claims are recorded for review; when online, a cosmetic purchase uses the server catalog and wallet. A timed-out cloud purchase is retried with the same saved idempotency key.

Daily login rewards are calculated from server UTC date and configured `daily_rewards`; the reward claim and wallet transaction are atomic and unique per player/day. A local-only claim remains possible while disconnected and stays local.

## Triggers and recovery

Sync runs on initial registration, any saved progress or setting change, after the app returns to the foreground, after network connectivity returns, and after a remote daily reward or cosmetic operation. The client sends snapshots rather than a request per arrow movement. On network failure, the game continues from local state and keeps its pending snapshot for retry.

Existing Play purchases are restored with the installed billing flow. A paid reward is displayed only after the API verifies the token with the Google Play Developer API; an offline pending Play transaction is retried when connectivity returns.

Returning players with a cached linked session can continue local gameplay while a free Render instance wakes. First sign-in and recovery need the API. [Render Free deployment](render-free-deployment.md)

For endpoint request and response formats, see `/api/v1/openapi.json` on the Arrows API.
