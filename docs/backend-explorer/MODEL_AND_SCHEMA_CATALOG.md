> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [DATABASE_INDEXES](DATABASE_INDEXES.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Model and schema catalog

The repository defines 29 Mongoose model/collection pairs across five files. This catalog groups their purpose without reproducing every field validator.

| Model file | Collections and purpose |
| --- | --- |
| Player.ts | players (account profile/status); player_sessions (hashed bearer sessions); player_identities (legacy identity mapping); player_email_identities (email mapping); player_email_otp_challenges (OTP lifecycle); player_progress (merged progress) |
| Economy.ts | coin_wallets (authoritative balance); coin_transactions (ledger); player_inventory; coin_packages; achievements; player_achievements; daily_rewards; reward_claims |
| Operations.ts | purchases; entitlements; audit_logs; service_nonces |
| Content.ts | cosmetics; redeem_codes; redemptions; giveaways; giveaway_participants; game_configurations; configuration_versions; analytics_events; migration_records; synchronization_events |
| SystemSetting.ts | system_settings (dynamic integration settings) |

CoinPackage, Achievement definitions, giveaways/participants, and AnalyticsEvent have no active mounted workflow or writer in the current source. DailyReward is read by the claim route but no startup seed was located. Other models support authentication, player progress, wallet, cosmetics, redeem codes, admin, billing, migration, and synchronization.

See DATABASE_RELATIONSHIPS.md and DATABASE_OPERATIONS.md.
