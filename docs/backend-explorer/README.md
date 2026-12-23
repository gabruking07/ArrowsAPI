# Arrows backend explorer and verification audit

For current setup instructions, start with [Arrows deployment on Render Free](../render-free-deployment.md), [Firestore cutover](../firestore-migration.md), and the [Android release build guide](ANDROID_RELEASE_BUILD_GUIDE.md). The diagrams, status reports, and test results below describe the earlier audit.

## Architecture at the time of the audit

Arrows is a React + TypeScript + Vite game with a Capacitor Android shell, shared deterministic puzzle logic, and an Express + Mongoose modular monolith. The cloud client module owns game-facing HTTP calls; backend route modules validate requests and orchestrate Mongoose operations. Google Play, AdMob and Resend are server integrations. The external KenoraTech portal is outside this repository scope.

### System map

~~~mermaid
flowchart LR
Game[React App + shared puzzle generator] --> Cloud[src/game/cloud.ts]
Cloud -->|HTTPS| API[Express middleware and 93 operations]
API --> Auth[Player sessions or admin HMAC]
API --> Modules[Player, gameplay, economy, billing, config, content]
Modules --> DB[(MongoDB: 41 model exports)]
Billing --> Play[Google Play Developer API]
Rewards --> AdMob[AdMob SSV callback]
Players --> Resend[Resend OTP email]
API --> Admin[43 admin operations]
~~~

## Audit summary

Historical note: the 650-row status distribution below comes from the prior audit. It is not a current, reproducible classification; several rows reuse generic evidence and have not been recalculated after this correction.

- Master prompt bullets traced: 650.
- Status counts:
- IMPLEMENTED AND VERIFIED: 56
- IMPLEMENTED BUT NOT FULLY TESTED: 270
- IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED: 44
- PARTIALLY IMPLEMENTED: 270
- NOT IMPLEMENTED: 8
- BROKEN: 0
- BLOCKED: 2
- NOT APPLICABLE: 0
- API operations: 93; admin operations: 43; shared admin contract operations: 43.
- Mongoose model exports: 41.
- Current explorer inventory: 104 Markdown files, including 8 release preparation documents added in the final release audit.
- Unit tests: 34 distinct passes (15 root/script and 19 server); standalone security command repeats 2; one MongoDB integration test skipped.
- Standard client build, admin contract and Capacitor sync passed. The SDK is present in the ignored local Gradle cache; native compilation is blocked by JDK 17 vs. configured Java 21. No current APK/AAB was generated.

## Current external and verification blockers

- MongoDB transaction/concurrency behavior and live provider flows remain unverified.
- Android native compilation and APK/AAB generation are blocked by the missing JDK 21 and upload signing configuration; no device was attached.
- External admin portal migration to contract v1.1.0 and scoped credentials remains separate.
- Route/controller/service/repository separation is incomplete and OpenAPI response schemas remain generic.
- The prior progression, achievement, giveaway and analytics-consent findings are corrected in source; see FINAL_CORRECTION_REPORT.md.

## Recommended next steps

1. Install JDK 21, build a fresh debug APK and verify it on a device.
2. Identify the Play Console upload identity and build a signed AAB using the existing upload key.
3. Run backend DB tests against a dedicated transaction-capable test database and verify provider flows on staging.
4. Coordinate ADMIN_INTEGRATION_HANDOFF.md with the external portal owner.

## Documentation index

- [ACHIEVEMENT_FLOW](./ACHIEVEMENT_FLOW.md)
- [AD_REMOVAL_FLOW](./AD_REMOVAL_FLOW.md)
- [ADMIN_API_FLOW](./ADMIN_API_FLOW.md)
- [ADMIN_INTEGRATION_HANDOFF](./ADMIN_INTEGRATION_HANDOFF.md)
- [ADMOB_SSV_FLOW](./ADMOB_SSV_FLOW.md)
- [ANALYTICS_FLOW](./ANALYTICS_FLOW.md)
- [ANDROID_BACKEND_COMMUNICATION](./ANDROID_BACKEND_COMMUNICATION.md)
- [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md)
- [ANDROID_INTEGRATION_REPORT](./ANDROID_INTEGRATION_REPORT.md)
- [ANDROID_NATIVE_INTEGRATIONS](./ANDROID_NATIVE_INTEGRATIONS.md)
- [ANTI_CHEAT_ARCHITECTURE](./ANTI_CHEAT_ARCHITECTURE.md)
- [APP_REVIEW_ACCESS_GUIDE](./APP_REVIEW_ACCESS_GUIDE.md)
- [API_COMPATIBILITY_REPORT](./API_COMPATIBILITY_REPORT.md)
- [API_CONTRACT_VERIFICATION](./API_CONTRACT_VERIFICATION.md)
- [API_ENDPOINT_CATALOG](./API_ENDPOINT_CATALOG.md)
- [API_ENDPOINTS](./API_ENDPOINTS.md)
- [API_WORKFLOWS](./API_WORKFLOWS.md)
- [AUTHENTICATION_FLOW](./AUTHENTICATION_FLOW.md)
- [AUTHORIZATION_FLOW](./AUTHORIZATION_FLOW.md)
- [BACKEND_ARCHITECTURE](./BACKEND_ARCHITECTURE.md)
- [BACKEND_FOLDER_STRUCTURE](./BACKEND_FOLDER_STRUCTURE.md)
- [BACKEND_INITIALIZATION](./BACKEND_INITIALIZATION.md)
- [BACKEND_OBSERVABILITY](./BACKEND_OBSERVABILITY.md)
- [BACKEND_PIPELINE](./BACKEND_PIPELINE.md)
- [BACKEND_REFACTORING_REPORT](./BACKEND_REFACTORING_REPORT.md)
- [BACKGROUND_JOB_ARCHITECTURE](./BACKGROUND_JOB_ARCHITECTURE.md)
- [BUILD_VERIFICATION_REPORT](./BUILD_VERIFICATION_REPORT.md)
- [COIN_PACKAGE_FLOW](./COIN_PACKAGE_FLOW.md)
- [COINS_AND_REWARDS_FLOW](./COINS_AND_REWARDS_FLOW.md)
- [COMPLETE_BACKEND_PIPELINE](./COMPLETE_BACKEND_PIPELINE.md)
- [COMPLETE_DATA_FLOW](./COMPLETE_DATA_FLOW.md)
- [CONTROLLER_FLOW](./CONTROLLER_FLOW.md)
- [COSMETIC_PURCHASE_FLOW](./COSMETIC_PURCHASE_FLOW.md)
- [DAILY_REWARD_FLOW](./DAILY_REWARD_FLOW.md)
- [DATA_SAFETY_PREPARATION](./DATA_SAFETY_PREPARATION.md)
- [DATA_RETENTION_POLICY](./DATA_RETENTION_POLICY.md)
- [DATABASE_ARCHITECTURE](./DATABASE_ARCHITECTURE.md)
- [DATABASE_INDEXES](./DATABASE_INDEXES.md)
- [DATABASE_INTEGRITY_REPORT](./DATABASE_INTEGRITY_REPORT.md)
- [DATABASE_MIGRATION_GUIDE](./DATABASE_MIGRATION_GUIDE.md)
- [DATABASE_OPERATIONS](./DATABASE_OPERATIONS.md)
- [DATABASE_RELATIONSHIPS](./DATABASE_RELATIONSHIPS.md)
- [DATABASE_SCHEMA_CATALOG](./DATABASE_SCHEMA_CATALOG.md)
- [DEPLOYMENT_GUIDE](./DEPLOYMENT_GUIDE.md)
- [EMAIL_SERVICE_FLOW](./EMAIL_SERVICE_FLOW.md)
- [ENVIRONMENT_CONFIGURATION](./ENVIRONMENT_CONFIGURATION.md)
- [ENVIRONMENT_REQUIREMENTS](./ENVIRONMENT_REQUIREMENTS.md)
- [ENVIRONMENT_SETUP_GUIDE](./ENVIRONMENT_SETUP_GUIDE.md)
- [ERROR_HANDLING](./ERROR_HANDLING.md)
- [EXTERNAL_CONFIGURATION_BLOCKERS](./EXTERNAL_CONFIGURATION_BLOCKERS.md)
- [EXTERNAL_INTEGRATIONS](./EXTERNAL_INTEGRATIONS.md)
- [EXTERNAL_PROVIDER_SETUP](./EXTERNAL_PROVIDER_SETUP.md)
- [FILE_DEPENDENCY_GRAPH](./FILE_DEPENDENCY_GRAPH.md)
- [FINAL_VERIFICATION_CHECKLIST](./FINAL_VERIFICATION_CHECKLIST.md)
- [FINAL_CORRECTION_REPORT](./FINAL_CORRECTION_REPORT.md)
- [FINAL_IMPLEMENTATION_STATUS](./FINAL_IMPLEMENTATION_STATUS.md)
- [FINAL_PRODUCTION_READINESS](./FINAL_PRODUCTION_READINESS.md)
- [FINAL_RELEASE_REPORT](./FINAL_RELEASE_REPORT.md)
- [FRONTEND_INTEGRATION_REPORT](./FRONTEND_INTEGRATION_REPORT.md)
- [FUNCTION_DEPENDENCY_GRAPH](./FUNCTION_DEPENDENCY_GRAPH.md)
- [GAME_PROGRESS_FLOW](./GAME_PROGRESS_FLOW.md)
- [GAME_WORKFLOWS](./GAME_WORKFLOWS.md)
- [GAMEPLAY_VERIFICATION_FLOW](./GAMEPLAY_VERIFICATION_FLOW.md)
- [GIVEAWAY_FLOW](./GIVEAWAY_FLOW.md)
- [GOOGLE_PLAY_RELEASE_CHECKLIST](./GOOGLE_PLAY_RELEASE_CHECKLIST.md)
- [GOOGLE_PLAY_RTDN_FLOW](./GOOGLE_PLAY_RTDN_FLOW.md)
- [IMPLEMENTATION_STATUS](./IMPLEMENTATION_STATUS.md)
- [IN_APP_PURCHASE_FLOW](./IN_APP_PURCHASE_FLOW.md)
- [INCOMPLETE_FEATURES](./INCOMPLETE_FEATURES.md)
- [INTEGRATION_TEST_REPORT](./INTEGRATION_TEST_REPORT.md)
- [INVENTORY_FLOW](./INVENTORY_FLOW.md)
- [LEGACY_MIGRATION_FLOW](./LEGACY_MIGRATION_FLOW.md)
- [LEVEL_COMPLETION_FLOW](./LEVEL_COMPLETION_FLOW.md)
- [MIDDLEWARE_FLOW](./MIDDLEWARE_FLOW.md)
- [MODEL_AND_SCHEMA_CATALOG](./MODEL_AND_SCHEMA_CATALOG.md)
- [OFFLINE_REWARD_FLOW](./OFFLINE_REWARD_FLOW.md)
- [OWNER_CONFIGURATION_CHECKLIST](./OWNER_CONFIGURATION_CHECKLIST.md)
- [ORIGINAL_ISSUES_RESOLUTION](./ORIGINAL_ISSUES_RESOLUTION.md)
- [PERFORMANCE_REPORT](./PERFORMANCE_REPORT.md)
- [PLAYER_WORKFLOWS](./PLAYER_WORKFLOWS.md)
- [POST_IMPLEMENTATION_AUDIT](./POST_IMPLEMENTATION_AUDIT.md)
- [PRODUCTION_READINESS](./PRODUCTION_READINESS.md)
- [PURCHASE_LIFECYCLE](./PURCHASE_LIFECYCLE.md)
- [PURCHASE_RECONCILIATION](./PURCHASE_RECONCILIATION.md)
- [PURCHASE_REFUND_FLOW](./PURCHASE_REFUND_FLOW.md)
- [README](./README.md)
- [REDEEM_CODE_FLOW](./REDEEM_CODE_FLOW.md)
- [RELEASE_ARTIFACT_REPORT](./RELEASE_ARTIFACT_REPORT.md)
- [RELEASE_SIGNING_GUIDE](./RELEASE_SIGNING_GUIDE.md)
- [REMAINING_ISSUES](./REMAINING_ISSUES.md)
- [REQUEST_RESPONSE_FLOW](./REQUEST_RESPONSE_FLOW.md)
- [REQUIREMENTS_TRACEABILITY_MATRIX](./REQUIREMENTS_TRACEABILITY_MATRIX.md)
- [SECURITY_ARCHITECTURE](./SECURITY_ARCHITECTURE.md)
- [SECURITY_TEST_REPORT](./SECURITY_TEST_REPORT.md)
- [SECURITY_VERIFICATION_REPORT](./SECURITY_VERIFICATION_REPORT.md)
- [SERVICE_LAYER_FLOW](./SERVICE_LAYER_FLOW.md)
- [SESSION_MANAGEMENT](./SESSION_MANAGEMENT.md)
- [SYNCHRONIZATION_FLOW](./SYNCHRONIZATION_FLOW.md)
- [SYSTEM_ARCHITECTURE](./SYSTEM_ARCHITECTURE.md)
- [TEST_EXECUTION_REPORT](./TEST_EXECUTION_REPORT.md)
- [UNREACHABLE_ROUTES_REPORT](./UNREACHABLE_ROUTES_REPORT.md)
- [UNUSED_CODE_REPORT](./UNUSED_CODE_REPORT.md)
- [WALLET_ARCHITECTURE](./WALLET_ARCHITECTURE.md)
- [WALLET_RECONCILIATION](./WALLET_RECONCILIATION.md)

The final release report documents current source changes, verification evidence and build/owner blockers. See FINAL_RELEASE_REPORT.md, GOOGLE_PLAY_RELEASE_CHECKLIST.md and OWNER_CONFIGURATION_CHECKLIST.md; prior requirement status totals are historical.
