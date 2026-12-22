# MongoDB to Firestore migration

## Source audit

The Android app hosts the React client from `src/` through Capacitor. `arrows/server` owns gameplay, player sessions, billing, AdMob reward callbacks and the signed Arrows admin API. The separate KenoraTech Admin service owns administrator identities, permissions, sessions, application registry, notifications and its own audit log. Preserve both API contracts for existing clients throughout the migration.

Current player ownership comes from a valid server session or the server's verified email OTP recovery flow. MongoDB `_id` and the existing public player ID identify the same account at different boundaries. Play Games platform authentication must establish a Play Games identity on the server. It can restore an account only after that identity has been linked to an independently identified game account. Existing email recovery remains available during transition.

Coins, debt and idempotency keys are persisted separately from client-reported progress. Verified campaign progress, inventory approval, purchase verification, entitlements, ad rewards, refund jobs and reconciliation cursors also have independent ownership and lifecycle. Preserve trust flags, balances, global and per-player uniqueness, current review states and worker leases. Local progress upload and cached entitlements must be scoped to the verified player before automatic account switching.

The checked-in schemas enumerate the fields below. The service source also references historical collections that can persist after their models are retired. Inventory both live databases, include unknown collections in the backup, and confirm their purpose before import. Campaign level generation is in the client. Use the live inventory to confirm whether any standalone level or leaderboard collections exist. Admin permissions also depend on owner definitions and app scopes enforced in the admin service.

## Collection and field map

`legacyId` denotes a document key derived from the original BSON identifier. Persist the original `_id`, all reference IDs and the independent UID mapping. The raw migration archive retains field names, values, nested fields and BSON types unchanged, including unknown fields. The table identifies the planned operational location after conversion. Gameplay and administrative namespaces are separate, and every listed operational path is server-only during migration.

| MongoDB collection | Planned Firestore document | Existing fields preserved |
| --- | --- | --- |
| `achievements` | `games/arrows/achievements/{legacyId}` | `achievementId`, `name`, `description`, `rule`, `active`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `ad_reward_sessions` | `games/arrows/adRewardSessions/{legacyId}` | `sessionId`, `playerId`, `placement`, `amount`, `adUnitId`, `status`, `transactionId`, `expiresAt`, `creditedAt`, `_id`, `createdAt`, `updatedAt` |
| `analytics_consent` | `games/arrows/players/{uid}/state/analyticsConsent` | `playerId`, `consent`, `updatedAt`, `_id` |
| `analytics_events` | `games/arrows/analyticsEvents/{legacyId}` | `playerId`, `eventId`, `schemaVersion`, `eventType`, `properties`, `occurredAt`, `createdAt`, `_id` |
| `audit_logs` | `games/arrows/auditLogs/{legacyId}` | `adminId`, `action`, `target`, `reason`, `before`, `after`, `requestId`, `createdAt`, `_id` |
| `coin_packages` | `games/arrows/coinPackages/{legacyId}` | `productId`, `coins`, `bonusCoins`, `description`, `version`, `enabled`, `displayOrder`, `updatedBy`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `coin_transactions` | `games/arrows/coinTransactions/{legacyId}` | `playerId`, `type`, `amount`, `grossAmount`, `debtApplied`, `debtChange`, `previousBalance`, `updatedBalance`, `previousDebtBalance`, `updatedDebtBalance`, `source`, `referenceId`, `idempotencyKey`, `adminId`, `reason`, `createdAt`, `_id` |
| `coin_wallets` | `games/arrows/players/{uid}/state/wallet` | `playerId`, `balance`, `debtBalance`, `revision`, `updatedAt`, `_id` |
| `configuration_drafts` | `games/arrows/configurationDrafts/{legacyId}` | `key`, `values`, `baseVersion`, `updatedBy`, `reason`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `configuration_versions` | `games/arrows/configurationVersions/{legacyId}` | `version`, `values`, `adminId`, `createdAt`, `_id` |
| `cosmetics` | `games/arrows/cosmetics/{legacyId}` | `cosmeticId`, `name`, `description`, `category`, `assetRef`, `rarity`, `coinPrice`, `available`, `releaseAt`, `expiresAt`, `limitedEdition`, `displayOrder`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `daily_rewards` | `games/arrows/dailyRewards/{legacyId}` | `day`, `coins`, `active`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `database_migrations` | `games/arrows/databaseMigrations/{legacyId}` | `migrationId`, `appliedAt`, `description`, `_id` |
| `entitlements` | `games/arrows/players/{uid}/entitlements/{legacyId}` | `playerId`, `entitlement`, `purchaseId`, `active`, `grantedAt`, `revokedAt`, `_id` |
| `game_configurations` | `games/arrows/configuration/{legacyId}` | `key`, `version`, `publishedAt`, `values`, `updatedBy`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `gameplay_completions` | `games/arrows/gameplayCompletions/{legacyId}` | `playerId`, `eventId`, `puzzleKey`, `generatorVersion`, `puzzleSeed`, `mode`, `payloadHash`, `status`, `reward`, `riskFlags`, `createdAt`, `_id` |
| `gameplay_risk_signals` | `games/arrows/gameplayRiskSignals/{legacyId}` | `playerId`, `eventId`, `mode`, `riskCode`, `payloadHash`, `status`, `reviewReason`, `reviewedBy`, `reviewedAt`, `createdAt`, `_id` |
| `giveaway_participants` | `games/arrows/giveawayParticipants/{legacyId}` | `giveawayId`, `playerId`, `joinedAt`, `selected`, `claimedAt`, `_id` |
| `giveaways` | `games/arrows/giveaways/{legacyId}` | `giveawayId`, `title`, `rewardType`, `rewardAmount`, `cosmeticId`, `startsAt`, `endsAt`, `maxWinners`, `maxEntries`, `entryCount`, `minimumVerifiedLevel`, `drawAlgorithm`, `drawParticipantCount`, `status`, `drawnAt`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `migration_records` | `games/arrows/legacyImportRecords/{legacyId}` | `playerId`, `migrationId`, `schemaVersion`, `payloadHash`, `sourceKeys`, `claimedCoins`, `coinReviewStatus`, `coinReviewReason`, `coinReviewedBy`, `coinReviewedAt`, `coinPreviousReviewStatus`, `claimedCosmeticIds`, `unverifiedCosmeticIds`, `claimedAchievements`, `status`, `createdAt`, `_id` |
| `play_billing_jobs` | `games/arrows/playBillingJobs/{legacyId}` | `jobKey`, `type`, `purchaseId`, `productId`, `tokenHash`, `encryptedPurchaseToken`, `status`, `attempts`, `nextAttemptAt`, `lockedAt`, `lockOwner`, `completedAt`, `lastErrorCode`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `play_notifications` | `games/arrows/playNotifications/{legacyId}` | `messageId`, `notificationType`, `packageName`, `productId`, `tokenHash`, `eventTimeMillis`, `status`, `lastErrorCode`, `processedAt`, `createdAt`, `_id` |
| `play_reconciliation_state` | `games/arrows/playReconciliationState/{legacyId}` | `key`, `cursorTimeMillis`, `windowStartTimeMillis`, `windowEndTimeMillis`, `pageToken`, `lockOwner`, `lockedUntil`, `_id` |
| `play_voided_purchases` | `games/arrows/playVoidedPurchases/{legacyId}` | `eventKey`, `tokenHash`, `orderId`, `voidedTimeMillis`, `voidedReason`, `status`, `purchaseId`, `amountReversed`, `recoveryShortfall`, `processedAt`, `createdAt`, `_id` |
| `player_achievements` | `games/arrows/players/{uid}/achievements/{legacyId}` | `playerId`, `achievementId`, `achievedAt`, `trust`, `rewardCoinsSnapshot`, `claimStatus`, `rewardClaimedAt`, `_id` |
| `player_email_identities` | `games/arrows/playerEmailIdentities/{legacyId}` | `playerId`, `email`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `player_email_otp_challenges` | `games/arrows/playerEmailChallenges/{legacyId}` | `email`, `codeHash`, `action`, `playerId`, `attempts`, `expiresAt`, `consumedAt`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `player_email_otp_cooldowns` | `games/arrows/playerEmailCooldowns/{legacyId}` | `key`, `expiresAt`, `_id` |
| `player_identities` | `games/arrows/legacyPlayerIdentities/{legacyId}` | `playerId`, `email`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `player_inventory` | `games/arrows/players/{uid}/inventory/{legacyId}` | `playerId`, `cosmeticId`, `acquiredAt`, `source`, `status`, `reviewReason`, `reviewedBy`, `reviewedAt`, `previousReviewStatus`, `_id` |
| `player_progress` | `games/arrows/players/{uid}/state/reportedProgress` | `playerId`, `unlockedLevel`, `adminRestoredLevel`, `completedLevels`, `totalCleared`, `hints`, `loginStreakCount`, `lastLoginClaimDate`, `perfectClears`, `bestStreakAllTime`, `challengesCompleted`, `starsByLevel`, `bestMovesByLevel`, `dailyCompletedDates`, `unlockedCosmetics`, `customLevels`, `settings`, `trust`, `clientUpdatedAt`, `syncedAt`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `player_sessions` | `games/arrows/playerSessions/{legacyId}` | `playerId`, `credentialHash`, `platform`, `deviceId`, `createdAt`, `lastActiveAt`, `expiresAt`, `revokedAt`, `_id` |
| `players` | `games/arrows/players/{uid}` | `publicId`, `credentialHash`, `credentialExpiresAt`, `displayName`, `accountType`, `status`, `platform`, `lastActiveAt`, `deletedAt`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `purchases` | `games/arrows/purchases/{legacyId}` | `playerId`, `productId`, `tokenHash`, `verifiedAt`, `state`, `coinsGranted`, `packageVersion`, `packageBaseCoins`, `packageBonusCoins`, `coinsReversed`, `coinRecoveryShortfall`, `entitlement`, `orderId`, `currency`, `priceMicros`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `redeem_codes` | `games/arrows/redeemCodes/{legacyId}` | `code`, `campaign`, `description`, `rewardType`, `rewardAmount`, `cosmeticId`, `maxRedemptions`, `redeemedCount`, `maxPerPlayer`, `startsAt`, `expiresAt`, `enabled`, `minLevel`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `redemptions` | `games/arrows/redemptions/{legacyId}` | `codeId`, `playerId`, `rewardType`, `rewardAmount`, `cosmeticId`, `createdAt`, `_id` |
| `reward_claims` | `games/arrows/rewardClaims/{legacyId}` | `playerId`, `rewardType`, `rewardKey`, `amount`, `referenceId`, `claimedAt`, `_id` |
| `service_nonces` | `games/arrows/serviceNonces/{legacyId}` | `nonce`, `expiresAt`, `_id` |
| `synchronization_events` | `games/arrows/synchronizationEvents/{legacyId}` | `playerId`, `eventId`, `eventType`, `payloadHash`, `receivedAt`, `status`, `_id` |
| `system_settings` | `games/arrows/systemSettings/{legacyId}` | `key`, `value`, `secret`, `disabled`, `updatedBy`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `verified_player_progress` | `games/arrows/players/{uid}/state/verifiedProgress` | `playerId`, `campaignUnlockedLevel`, `verifiedCampaignClears`, `updatedAt`, `_id` |

| MongoDB admin collection | Planned Firestore document | Existing fields preserved |
| --- | --- | --- |
| `admin_account_tokens` | `adminAccountTokens/{legacyId}` | `tokenHash`, `kind`, `adminId`, `targetEmail`, `expiresAt`, `usedAt`, `_id` |
| `admin_accounts` | `adminUsers/{uid}` | `ownerKey`, `email`, `displayName`, `active`, `passwordHash`, `lastLoginAt`, `notificationPreferences`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `admin_applications` | `adminApplications/{legacyId}` | `appId`, `name`, `slug`, `description`, `icon`, `category`, `platforms`, `packageName`, `websiteUrl`, `backendUrl`, `status`, `connectionStatus`, `currentVersion`, `integrationVersion`, `modules`, `lastSuccessfulConnectionAt`, `_id`, `createdAt`, `updatedAt`, `__v` |
| `admin_audit_logs` | `auditLogs/{legacyId}` | `eventId`, `actorId`, `appId`, `action`, `targetType`, `targetId`, `reason`, `requestId`, `idempotencyKey`, `before`, `after`, `result`, `createdAt`, `_id` |
| `admin_email_jobs` | `adminEmailJobs/{legacyId}` | `dedupeKey`, `template`, `recipientHash`, `status`, `attempts`, `providerId`, `lastErrorCode`, `createdAt`, `updatedAt`, `expiresAt`, `_id` |
| `admin_notifications` | `adminNotifications/{legacyId}` | `category`, `severity`, `title`, `message`, `appId`, `readAt`, `createdAt`, `_id` |
| `admin_sessions` | `adminSessions/{legacyId}` | `tokenHash`, `csrfHash`, `adminId`, `userAgent`, `ipHash`, `createdAt`, `lastActivityAt`, `expiresAt`, `_id` |
| `admin_system_settings` | `adminSystemSettings/{legacyId}` | `key`, `encryptedValue`, `disabled`, `updatedBy`, `_id`, `createdAt`, `updatedAt`, `__v` |

Where an operational document requires a unique key, reserve it in the same Firestore transaction as the mutation. MongoDB compound and sparse uniqueness constraints do not transfer through an index definition. Preserve TTL semantics at read time as well as through cleanup, since expiration can be asynchronous. Protect credential hashes, encrypted settings, billing tokens and audit payloads behind backend-only access. Public player views must contain an explicitly selected field set.

## Read-only audit and staging

Use the Arrows server directory with Node 22 or later. Supply `ARROWS_MIGRATION_MONGO_URI` or `ADMIN_MIGRATION_MONGO_URI` through the environment using a read-only account authorized for the respective production database. The commands use `arrows_prod` and `kenoratech_admin_prod` explicitly. Store snapshot artifacts on a private encrypted volume outside the repositories.

```sh
npm run db:firestore -- audit arrows
npm run db:firestore -- audit admin
npm run db:firestore -- snapshot arrows /private/arrows-snapshot
npm run db:firestore -- snapshot admin /private/admin-snapshot
npm run db:firestore -- verify /private/arrows-snapshot
npm run db:firestore -- verify /private/admin-snapshot
npm run db:firestore -- relationships /private/arrows-snapshot
npm run db:firestore -- relationships /private/admin-snapshot
npm run db:firestore -- compare /private/arrows-snapshot /private/arrows-final-snapshot
```

The snapshot stream reads each database in a MongoDB snapshot session. It writes raw BSON and collection metadata, verifies document counts and fingerprints, and marks the snapshot complete only after successful collection export. Audit and snapshot operations have read-only access to MongoDB. Take and test a separate managed MongoDB backup for both databases and protect the existing backend encryption and session secrets in the deployed secret manager. [MongoDB backup documentation](https://www.mongodb.com/docs/database-tools/mongodump/)

To verify that an exported archive can be used for recovery, point `ARROWS_RESTORE_CHECK_MONGO_URI` at an isolated local MongoDB instance, such as `mongodb://127.0.0.1:37043`, and run `npm run db:firestore -- restore-check /private/arrows-snapshot`. The command creates a randomly named scratch database, compares restored BSON, indexes and collection or view metadata, then removes the scratch database. It verifies document contents before enabling secondary indexes, including TTL indexes. Repeat for the admin archive. Use the Atlas restore procedure separately for the managed backups.

Use the comparison report to count records inserted, changed or deleted between two snapshots, including unmodeled collections. Take a final snapshot after draining writers for the cutover rehearsal. The report verifies both archives and compares records without printing identity or document values. Changes between snapshots still require replay or a fresh import and application-level reconciliation.

The relationship report counts MongoDB ObjectId references to players, purchases, giveaways, redeem codes and administrators. Compare unresolved, absent and invalid references against the existing data and account-deletion rules before the operational import. Some historical and optional references may legitimately be absent. The report leaves source records intact for review.

Start the Firestore emulator from the game repository root using `firebase.json`. Set `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` and supply a `demo-` project ID for staging and reconciliation. Stage both manifests separately. Repeating a stage for the same manifest verifies or resumes the same archive records. The tool validates count, original identifier, content digest and each stored chunk. An interrupted stage does not mark the manifest verified.

```sh
npm run db:firestore -- stage /private/arrows-snapshot demo-kenoratech-gaming
npm run db:firestore -- stage /private/admin-snapshot demo-kenoratech-gaming
npm run db:firestore -- reconcile /private/arrows-snapshot demo-kenoratech-gaming
npm run db:firestore -- reconcile /private/admin-snapshot demo-kenoratech-gaming
npm run build
npm run db:firestore -- seed-player-uids /private/arrows-snapshot demo-kenoratech-gaming
npm run db:firestore -- stage-game-state /private/arrows-snapshot demo-kenoratech-gaming
npm run db:firestore -- stage-admin-state /private/admin-snapshot demo-kenoratech-gaming
npm run db:firestore -- status <snapshot-id> demo-kenoratech-gaming
```

The Firestore staging namespace is `migrationRecords/{snapshotId}/sourceCollections/{collectionHash}/sourceRecords/{recordHash}/bsonChunks/{chunk}`. It is private backend storage. A verified staging record represents a BSON round trip, while Firestore application repositories and indexes need their own functional reconciliation against the planned operational paths.

The UID rehearsal reads the verified Arrows snapshot and reserves one stable internal UID per legacy player. It validates the associated user records and can be retried. A reserved UID has no Play Games identity until the first link authorized by verified legacy ownership. This command is limited to a loopback Firestore emulator and a demo project.

The player state rehearsal stages profiles, reported progress, verified progress, wallets, inventory, achievements and entitlements using those UIDs in a snapshot-specific namespace. It checks legacy IDs, timestamps, hint balances, wallet revisions and debt, entitlement status and the original purchase reference. It fails on missing player references, unhandled BSON types or conflicting records. The original raw snapshot retains all collections and values. The status command reports counts and verification state without disclosing player data.

`stage-game-state` expands that rehearsal to all mapped Arrows collections, including purchase verification records, the coin ledger, game configuration, session credentials, reward claims and worker state. It records a `gameState` verification result and per-collection document counts. For each projected player, the rehearsal also reads a Firestore save through the game API's snapshot formatter and checks that the profile, progress, wallet, inventory and entitlements belong to the expected account. The full game and admin rehearsals verify destination counts and stop on unmapped collections, views or time-series collections so unexpected production data must be reviewed before cutover.

The admin state rehearsal copies the eight modeled admin collections into a separate snapshot-specific namespace. It preserves owner designations, session references, encrypted settings and audit details. The same deny-by-default rules protect this data. The live admin panel still uses its existing MongoDB-backed APIs.

## Play Games v2 sign-in

In Play Console, open the Play Games Services configuration for `com.arrowslogicescape.game`. The Games Services project ID provided for Arrows is `249704517758`. Confirm the Android credential uses the Play App Signing certificate, verify the game server web credential and authorize internal testers. Use the Android app registration in Firebase project `kenoratech-gaming` and register its Play Integrity App Check provider for the tester build. [Play Games server access](https://developer.android.com/games/pgs/android/server-access) · [Firebase Play Integrity setup](https://firebase.google.com/docs/app-check/android/play-integrity-provider)

Copy the matching Firebase `google-services.json` to the ignored `android/app/google-services.json` path. Set `ARROWS_PLAY_GAMES_APPLICATION_ID` and `ARROWS_PLAY_GAMES_SERVER_CLIENT_ID` when building an internal pilot APK. Both values are public identifiers. Store the OAuth client secret and Firebase service account credentials exclusively in the backend secret settings. Use Application Default Credentials for Firebase Admin.

Configure an isolated development or test backend with these variables and its own MongoDB database. The existing player APIs keep authority during this pilot.

| Variable | Purpose |
| --- | --- |
| `ARROWS_PLAY_GAMES_PILOT` | Set to `true` on the isolated test backend. Identity links are stored under `migrationPilots/arrows` |
| `ARROWS_PLAY_GAMES_SIGN_IN` | Enable verified Play Games sign-in on the release backend after internal testing. It uses the production identity namespace |
| `PLAY_GAMES_APPLICATION_ID` | Game Services project ID from Play Console |
| `PLAY_GAMES_SERVER_CLIENT_ID` | Web client ID registered with Play Games Services |
| `PLAY_GAMES_SERVER_CLIENT_SECRET` | Private secret for that web credential |
| `FIREBASE_PROJECT_ID` | Firebase project, defaults to `kenoratech-gaming` |
| `FIREBASE_ANDROID_APP_ID` | Android app registration ID from the matching Firebase config |
| `GOOGLE_APPLICATION_CREDENTIALS` | Protected credential file when the hosting platform does not provide Application Default Credentials |

The Android build requests a Play Games authorization code and Play Integrity App Check token. The backend exchanges the one-time code and verifies the game and player through Google. Returning players receive a gameplay session for their original account. A first-time Play Games profile can explicitly create a new account or recover an existing save. Firestore assigns one internal UID per profile and reserves the original game account ID. The gameplay APIs continue to read and write that account in MongoDB. [Play Games server access](https://developer.android.com/games/pgs/android/server-access) · [Google token verification](https://developer.android.com/games/services/web/api/rest/v1/applications/verify)

The updated Android sign-in screen uses Play Games. An existing Android session can link its save from **Profile**, and a player on a fresh install can use **Recover an existing save**. A one-time code verifies the email on the old save and requires a verified Play Games profile to redeem it. Both options retain the existing player ID. The email sign-in endpoints remain available to older builds and web clients during the transition. To switch profiles, sign out in Arrows and change the account for Arrows in Play Games before signing in again.

After the Play Games release reaches players and existing save recovery is verified, set `ARROWS_EMAIL_SIGN_IN_ENABLED=false` to turn off email-only session creation and email linking. Play Games recovery can still send and redeem a one-time ownership code; it always requires a verified Play Games profile to open the session. Keep the email delivery settings for that recovery flow.

Point the internal build's `VITE_ARROWS_API_URL` at the isolated backend and confirm `/api/v1/player/auth/play-games/status` reports `enabled` and `gameplaySignIn`. Build a signed AAB with `npm run android:bundle` using the existing upload key. Play Games builds default to version code 2. Set `ARROWS_ANDROID_VERSION_CODE` higher than the highest version already uploaded to Play if needed. Then verify a new account, linking an existing save, restoring from a fresh install, offline retry, switching between profiles, and account deletion through the internal track. Compare the player ID, campaign unlocks, wallet, inventory and entitlements before and after linking. Keep MongoDB available throughout this rollout.

### Local verification

Run the existing build and test suites, then run the private-archive and identity integration tests against the isolated emulator. The Firestore rules deny direct client reads and writes during pilot work.

```sh
npm run typecheck
npm run test:unit
firebase emulators:exec --only firestore,auth --project demo-kenoratech-gaming "npm --prefix server run test:firestore"
```

### Verification status

| Check | Result |
| --- | --- |
| Android without pilot configuration | Debug Java compilation passed |
| Android with Firebase and Play Games dependencies | Debug APK build uses the supplied Games Services project ID `249704517758` |
| Existing Arrows unit and player API integration tests | Passed against a disposable MongoDB replica set where required |
| Existing centralized admin typecheck, contract and security tests | Passed |
| BSON archive, concurrent UID claims, player state, full game projection, admin state and Firestore rules | Verified against isolated Firebase emulators |
| BSON restore, unique indexes and views | Verified against a disposable local MongoDB replica set |
| Real Play Games sign-in, App Check, migration recovery, reinstall and cross-device progress | Pending a configured Play internal test |
| Both live source inventories, production backup and count reconciliation | Pending read-only access to the production databases |

The existing game and admin APIs still use MongoDB for live storage. The player-state rehearsal uses snapshot-specific Firestore paths. A release requires the operational repositories and indexes for all live API and worker paths, the admin migration, a tested plan for writes made during migration and a verified rollback. The existing application IDs, signing configuration and billing products govern the first internal release. Compare the release version code with the version already uploaded to Play Console before building that release.

## Manual campaign-level recovery

Have the player verify the email on their existing Arrows account. Then open **Admin → Arrows → Players → Restore campaign levels**, enter that verified email, and confirm the player ID from the support request. Enter the highest campaign level supported by the previous save or backup and record the reason. The recovery allows play at that level after sync and keeps existing progress and wallet balances. Completion rewards apply when the player actually clears a level for the first time. The live recovery requires the existing Arrows API and an integration key scoped to `arrows.migrations.manage`.

The Firestore adjustment repository locates an active account by its Arrows player ID. It applies a campaign unlock, a dated daily challenge completion, and a signed coin adjustment in one audited transaction. Coin changes use the existing wallet cap and refund-debt rules. Retried requests return the original result. Restoring progress records no extra coin or achievement reward. The repository is tested in the emulator while the live admin panel uses its existing backend until the authoritative datastore cutover.

## Production cutover and rollback

1. Confirm the live inventory for both sources, grant least-privilege backend access, and test restoring each managed backup into an isolated database.
2. Capture changes from both MongoDB sources starting before the snapshot. Persist resume tokens durably. Replay inserts, updates, replacements and deletions in source order, including operations from old Android clients, scheduled workers and the admin service. Recover change stream interruptions and reconcile backlogs before an authority change.
3. Develop and exercise each Firestore transaction against the existing route contract. Reconcile document IDs and relationships, wallet ledger and debt, purchase token uniqueness, entitlement ownership, reward claims, pending jobs, administrator access and account deletion. Prove app upgrade, reinstall, offline recovery, account switching and cross-device restoration without applying another account's local queues.
4. Rehearse preserving old APIs while moving their repository implementation. Drain in-flight operations and workers, compare the final checkpoint on both stores, and have the owner approve the authority switch. Keep exactly one authoritative writer for each feature and API.
5. Retain the MongoDB deployment and independently tested backups. If the new authority has accepted writes, replay them to MongoDB and verify balances, purchases and progress before redirecting write traffic. Keep operations on the current authority until that rollback is ready. Remove the old connection and schemas only after approval of the verified cutover and rollback window.

