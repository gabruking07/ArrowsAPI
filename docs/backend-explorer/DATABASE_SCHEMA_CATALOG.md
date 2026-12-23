# Database schema catalog

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Mongoose model exports found: 41. Custom collection names are shown as declared in model files. Relationships are logical ObjectId/string references; schemas do not declare MongoDB foreign-key constraints.

| Model | Collection | Purpose | Relationship and primary index |
|---|---|---|---|
| Player | players | Account status, account type and activity. | Root for player-owned records. |
| PlayerSession | player_sessions | Hashed bearer session, device/platform, expiry, revocation and last activity. | playerId -> Player._id; TTL expiresAt. |
| LegacyPlayerIdentity | player_identities | Legacy identity links retained for migration. | playerId -> Player._id. |
| PlayerEmailIdentity | player_email_identities | Normalized linked email identity. | playerId -> Player._id; email unique. |
| EmailOtpChallenge | player_email_otp_challenges | Hashed short-lived OTP challenge and attempt state. | Optional playerId -> Player._id; TTL expiresAt. |
| EmailOtpCooldown | player_email_otp_cooldowns | Per-key OTP send cooldown and rate-limit state. | key unique; expiresAt TTL. |
| PlayerProgress | player_progress | Progress snapshot, trust marker and settings. | playerId -> Player._id; one per player. |
| Wallet | coin_wallets | Authoritative spendable balance and refund recovery debt. | playerId -> Player._id; unique. |
| CoinTransaction | coin_transactions | Coin/debt ledger, source, idempotency and before/after values. | playerId -> Player._id; idempotencyKey unique. |
| Inventory | player_inventory | Owned cosmetics, source and legacy review state. | playerId -> Player._id; unique playerId + cosmeticId. |
| CoinPackage | coin_packages | Product-to-coin mapping and display order. | productId unique. |
| Achievement | achievements | Achievement definition and supported rule data. | achievementId unique. |
| PlayerAchievement | player_achievements | Player achievement and trust status. | playerId -> Player._id; compound unique. |
| DailyReward | daily_rewards | Reward amount and active state by streak day. | day unique. |
| RewardClaim | reward_claims | Exactly-once reward key and granted amount. | playerId -> Player._id; compound unique. |
| Purchase | purchases | Verified Play purchase, keyed token hash and refund state. | playerId -> Player._id; tokenHash unique and hidden. |
| Entitlement | entitlements | Paid entitlement state. | playerId -> Player._id; purchaseId -> Purchase._id. |
| ArrowsAudit | audit_logs | Admin action, reason, before/after and request id. | createdAt; target + createdAt. |
| ServiceNonce | service_nonces | Single-use admin HMAC nonce. | nonce unique; TTL expiresAt. |
| GameplayCompletion | gameplay_completions | Puzzle evidence, completion status and reward. | playerId + eventId unique; partial unique verified puzzle. |
| VerifiedProgress | verified_player_progress | Server-authoritative campaign unlock and verified clear count. | playerId -> Player._id; unique. |
| GameplayRiskSignal | gameplay_risk_signals | Reviewable gameplay risk code and evidence hash. | playerId + eventId + riskCode unique. |
| AdRewardSession | ad_reward_sessions | Pending/credited/expired server ad session. | sessionId unique; TTL expiresAt + one day. |
| PlayBillingJob | play_billing_jobs | Durable Play consume/ack retry state. | jobKey unique; status + nextAttemptAt. |
| PlayNotification | play_notifications | Google Pub/Sub RTDN event receipt and state. | messageId unique. |
| PlayVoidedPurchase | play_voided_purchases | Refund/void event and recovery state. | eventKey and tokenHash unique. |
| PlayReconciliationState | play_reconciliation_state | Voided-purchase cursor, page token and lease lock. | key unique. |
| DatabaseMigration | database_migrations | Applied migration id and description. | migrationId unique. |
| Cosmetic | cosmetics | Shop content, price and publication timing. | cosmeticId unique. |
| RedeemCode | redeem_codes | Campaign reward rules, caps and active dates. | code unique; enabled + startsAt + expiresAt. |
| Redemption | redemptions | Player redemption history. | codeId + playerId unique; playerId + createdAt. |
| Giveaway | giveaways | Prize, start/end, winner cap and lifecycle. | giveawayId unique; status + dates. |
| GiveawayParticipant | giveaway_participants | Join, winner selection and claim state. | giveawayId + playerId unique. |
| GameConfig | game_configurations | Active public config values and version. | key unique. |
| ConfigVersion | configuration_versions | Published configuration snapshots. | version unique. |
| ConfigurationDraft | configuration_drafts | Admin configuration draft with base version and audit reason. | key unique. |
| AnalyticsEvent | analytics_events | Analytics event with filtered scalar properties. | playerId + eventId unique; createdAt; 90-day TTL. |
| AnalyticsConsent | analytics_consent | Account analytics consent state and change time. | playerId -> Player._id; unique. |
| MigrationRecord | migration_records | Idempotent legacy snapshot and review decisions. | playerId + migrationId unique; review status index. |
| SynchronizationEvent | synchronization_events | Idempotent progress snapshot receipt. | playerId + eventId unique. |
| SystemSetting | system_settings | Encrypted Google Play settings, excluded by default. | key unique. |

Shared relationships: playerId fields refer to Player._id; Purchase entitlement points to Purchase._id; inventory and redemptions refer to cosmetic/code identifiers; GiveawayParticipant uses giveawayId plus playerId; ledger/reward keys support replay-safe mutation.

~~~mermaid
erDiagram
Player ||--|| Wallet : owns
Player ||--o{ CoinTransaction : has_ledger
Player ||--o{ PlayerSession : has_sessions
Player ||--o| PlayerProgress : has_progress
Player ||--o{ GameplayCompletion : submits
Player ||--o{ RewardClaim : claims
Player ||--o{ Inventory : owns
Purchase ||--o{ Entitlement : grants
Giveaway ||--o{ GiveawayParticipant : includes
RedeemCode ||--o{ Redemption : records
GameConfig ||--o{ ConfigVersion : snapshots
~~~
