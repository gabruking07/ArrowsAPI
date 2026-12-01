# Local Arrows data migration

## Existing storage inspected

The game uses browser `localStorage` in its Capacitor WebView. It has no local SQLite database. The main profile keys are:

| Key | Contents / handling |
| --- | --- |
| `arrows_puzzle_progress_v3` | Current level, stars, moves, daily challenge dates, coins, hints, streaks, cosmetics, equipped appearance, custom levels, profile name, audio/haptic/theme/language settings, cloud preference, tutorial state and a local Remove Ads flag. Kept on the device. |
| `arrows_puzzle_progress_v2` | Legacy save fallback. The loader now carries forward available progress, cosmetics, settings and custom levels before writing v3. The old key is retained. |
| `arrows_puzzle_legacy_backup_v1` | First-load immutable raw copies of existing v3/v2 keys, when present. Preserved locally so a parser or future migration correction cannot silently destroy the original bytes. |
| `arrows_granted_coin_tokens_v1` | Local duplicate-display guard for Google Play coin purchase callbacks. Kept on the device. Play purchase tokens are re-verified against Google Play by the API. |
| `arrows_cloud_credential_v1` | Prior client-generated cloud bearer. On Android it is copied into the Android Keystore encrypted credential store, then the plaintext token key is removed. New Android credentials are created and stored through the same Keystore-backed Capacitor plugin. |
| `arrows_cloud_migration_v1:<playerId>` | Written only after the API acknowledges migration or confirms the account already has a migration record. Does not replace or delete the save. |
| `arrows_pending_sync_event_v1:<playerId>` | Latest unsent progress snapshot and idempotency event ID. Removed only after API acknowledgement. |

Android's Google Play billing library is also queried at startup and when the app resumes. Existing transactions are re-submitted to the API for verification and restored entitlements; the app does not migrate a local `adsRemoved` boolean as proof of purchase.

## Version 1 policy

The migration ID is `legacy-v1`. The API creates one unique `migration_records` row per player and migration ID. A retry with the same snapshot is idempotent. A different snapshot for an already claimed ID receives a conflict. Subsequent progress changes use the separate idempotent synchronization-event API.

The migration preserves progress, stars, best moves, hints, daily history, streak fields, achievements derived from local statistics, settings and custom levels. Progress is marked `client_reported_unverified`; it is retained for support and display but is not treated as server-verified gameplay.

The local coin amount is recorded as a legacy claim with `coinReviewStatus: review_required`. It is **not** added to `coin_wallets`, because local storage can be edited and there is no signed ledger proving how the balance was earned. An administrator can review the claim and make a separate signed, reasoned coin adjustment. Campaign and rewarded-ad coins earned offline remain local until they can be independently verified.

Default free cosmetics are accepted. Other local cosmetic IDs are stored in `player_inventory` with `legacy_pending_review`; a reviewer can approve them, or grant an approved cosmetic through an audited admin action. A locally stored Remove Ads flag is never made a server entitlement. Remove Ads and coin package entitlements require a valid Google Play Publisher API receipt.

This policy avoids converting an edited client balance or fake paid entitlement into an authoritative reward while keeping the original local data available. A successful server acknowledgement does not delete the local save or the v2 fallback.

## Collections and trust

The API uses the requested separate collections: `players`, `player_sessions`, `player_progress`, `coin_wallets`, `coin_transactions`, `cosmetics`, `player_inventory`, `coin_packages`, `purchases`, `entitlements`, `redeem_codes`, `redemptions`, `giveaways`, `giveaway_participants`, `achievements`, `player_achievements`, `daily_rewards`, `reward_claims`, `game_configurations`, `configuration_versions`, `analytics_events`, `migration_records`, `synchronization_events` and `audit_logs`. It also creates `player_recovery_codes` and `service_nonces` for recovery and replay protection.

Unique indexes protect player IDs, sessions, migrations, sync events, transaction idempotency keys, Play purchase token hashes, inventory ownership, redemptions, daily claims and admin nonces. Wallet changes, verified purchases, daily rewards, redeem rewards and administrative adjustments use MongoDB transactions.

## Deletion

An authenticated player can request deletion with `POST /api/v1/player/me/delete` and `{ "confirm": true }`. The API revokes player sessions and recovery codes and deletes the player's profile, progress, wallet, inventory, purchases, entitlements, redemptions, migration and synchronization records in one transaction. Local device data is not erased automatically.
