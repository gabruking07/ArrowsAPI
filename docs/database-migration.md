# Local Arrows data migration

## Existing storage inspected

The game currently uses browser `localStorage` in its Capacitor WebView and has no local SQLite database. Game and cloud code now access browser storage through the `BrowserStorageRepository` boundary in `src/game/storage.mjs`; this keeps existing synchronous save formats working while a native repository is evaluated. The maintained Capacitor Community SQLite project has a Capacitor 8 release, but dependency installation stalled in this network-restricted environment, so no SQLite plugin or partial native database was added. Existing saves continue to use the tested browser/WebView storage path.

The main profile keys are:

| Key | Contents / handling |
| --- | --- |
| `arrows_puzzle_progress_v3` | Signed-in player's level, stars, moves, daily history, coins, hints, cosmetics, custom levels, profile name and settings. Removed on sign-out and whenever the app starts without a linked account. |
| `arrows_puzzle_progress_v2` | Legacy save fallback. Removed with other player data on sign-out or signed-out startup; it is not imported into a newly signed-in account. |
| `arrows_puzzle_legacy_backup_v1` | Reviewable raw backup of v3/v2 before active account data is cleared. Retained across sign-out and signed-out startup; never automatically imported into another account. |
| `arrows_local_coin_balance_v1:<playerId>` | Per-account coin balance cache for this device. Retained across sign-out and restored only when that same player signs in again. It is not uploaded to or used to credit the server wallet. |
| `arrows_granted_coin_tokens_v1` | Local duplicate-display guard for Google Play coin purchase callbacks. Removed on sign-out. Play purchase tokens are re-verified against Google Play by the API. |
| `arrows_cloud_credential_v1` | Cloud bearer credential. Removed from browser storage and Android Keystore on sign-out. |
| `arrows_cloud_migration_v1:<playerId>` | Acknowledged migration marker. Removed on sign-out. |
| `arrows_pending_sync_event_v1:<playerId>` | Unsent progress snapshot and event ID. Removed on sign-out so data from one account cannot be sent after another account signs in. |
| `arrows_verified_remove_ads_v1` and `arrows_cosmetic_purchase_v1:*` | Account-specific entitlement cache and pending purchase idempotency keys. Removed on sign-out. |
| `arrows_cloud_reference_cache_v1` | Public game configuration and cosmetic catalog cache. Not player-specific, so retained across sign-out. |

Android's Google Play billing library is also queried at startup and when the app resumes. Existing transactions are re-submitted to the API for verification and restored entitlements; the app does not migrate a local `adsRemoved` boolean as proof of purchase.

## Version 1 policy

The migration ID is `legacy-v1`. The API creates one unique `migration_records` row per player and migration ID. A retry with the same snapshot is idempotent. A different snapshot for an already claimed ID receives a conflict. Subsequent progress changes use the separate idempotent synchronization-event API.

The migration preserves progress, stars, best moves, hints, daily history, streak fields, achievements derived from local statistics, settings and custom levels. Progress is marked `client_reported_unverified`; it is retained for support and display but is not treated as server-verified gameplay.

The local coin amount is recorded as a legacy claim with `coinReviewStatus: review_required`. It is **not** added to `coin_wallets`, because local storage can be edited and there is no signed ledger proving how the balance was earned. An administrator can review the claim and make a separate signed, reasoned coin adjustment. Campaign and rewarded-ad coins earned offline remain local until they can be independently verified.

Default free cosmetics are accepted. Other local cosmetic IDs are stored in `player_inventory` with `legacy_pending_review`; a reviewer can approve them, or grant an approved cosmetic through an audited admin action. A locally stored Remove Ads flag is never made a server entitlement. Remove Ads and coin package entitlements require a valid Google Play Publisher API receipt.

This policy avoids converting an edited client balance or fake paid entitlement into an authoritative reward. Player progress is cleared from the device at sign-out; the linked account restores its save at the next sign-in. The device retains a separate account-keyed coin cache so locally earned coins survive sign-out and sign-in on that device without being credited to the server wallet.

## Collections and trust

The API uses the requested separate collections: `players`, `player_sessions`, `player_progress`, `coin_wallets`, `coin_transactions`, `cosmetics`, `player_inventory`, `coin_packages`, `purchases`, `entitlements`, `redeem_codes`, `redemptions`, `giveaways`, `giveaway_participants`, `achievements`, `player_achievements`, `daily_rewards`, `reward_claims`, `game_configurations`, `configuration_versions`, `analytics_events`, `migration_records`, `synchronization_events` and `audit_logs`. It also creates `service_nonces` for replay protection.

Unique indexes protect player IDs, sessions, migrations, sync events, transaction idempotency keys, Play purchase token hashes, inventory ownership, redemptions, daily claims and admin nonces. Wallet changes, verified purchases, daily rewards, redeem rewards and administrative adjustments use MongoDB transactions.

## Deletion

An authenticated player can request deletion with `POST /api/v1/player/me/delete` and `{ "confirm": true }`. The API revokes player sessions and deletes the player's profile, progress, wallet, inventory, purchases, entitlements, redemptions, migration and synchronization records in one transaction. This operation changes production records and must only be run when the player explicitly requests deletion. Legacy guest accounts remain retained; do not run `delete:guest-accounts` against production as part of this upgrade.
