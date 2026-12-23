# Remaining issues

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Current findings verified against repository state on 2026-12-04. Source fixes do not eliminate integration and release blockers.

| Priority | Remaining issue | Current evidence | Next required action |
|---|---|---|---|
| High | MongoDB transaction and concurrency guarantees are unverified. | The integration test skips without ARROWS_TEST_MONGODB_URI. | Run against an isolated replica set and test rollback, duplicate events, wallet concurrency, deletion and giveaway draws. |
| High | Android native build and APK/AAB output are unavailable. | Cached SDK API 36 and build tools were found; Capacitor sync passes. JDK 17 fails because the project requests Java source release 21. ADB starts but finds no attached target. | Install JDK 21, build a fresh debug APK, then install/test on a device or emulator. |
| High | Live provider setup is unverified. | No Resend, Google Play/RTDN or AdMob live verification was performed. | Configure credentials and test only in provider-approved staging/sandbox environments. |
| High | External admin portal compatibility is unverified. | Shared Arrows contract is now v1.1.0 with 43 operations; portal repository is outside this project. | Have the portal consume the new bundle and migrate to explicitly scoped HMAC service credentials. |
| Medium | Route/controller/service/repository separation is incomplete. | Feature routers still perform substantial validation, authorization and database orchestration. | Refactor incrementally by feature without changing collections or endpoint behavior. |
| Medium | OpenAPI response schemas are generic and request coverage is incomplete. | server/src/openapi.ts uses a generic ApiResponse for most routes. | Add per-operation request/response/error schemas and verify against Zod/controller behavior. |
| Medium | Durable worker coverage is limited. | Current workers cover Play fulfillment, voided-purchase reconciliation and giveaway lifecycle. | Add and test retention/session cleanup and other required durable work only where policy requires it. |
| Medium | The previous 650-row matrix classification is not trustworthy as a current aggregate. | Many rows reuse generic source/test evidence; historical counts were not recomputed. | Reconcile every original requirement row against current source and actual test results before publishing category totals. |
| High | Play upload signing is not configured in the workspace. | No upload keystore or signing environment variables were found; release task guard correctly rejected an unsigned AAB request. | Owner identifies the existing Play upload key and configures it through protected local/CI secrets. Do not generate a replacement before checking Play Console. |
| High | Hosted privacy and account deletion URLs are missing. | Local privacy policy URL is empty and no external account deletion URL is configured. | Host both pages, add URLs in app/Play Console, and verify deletion behavior and retention. |
| Medium | Android minSdk setting needs confirmation. | Project/merged manifest minSdk is 24; current Capacitor Android docs state API 26+. | Confirm supported device range against the installed Capacitor release and test it. |
| Medium | Default build output permissions required cleanup in this environment. | Previous generated directories owned by another account were removed after verifying they were ignored build outputs. Current client build now passes to normal `dist/`. | No current blocker for client build; preserve this historical finding only as context. |
| External | Provider and deployment configuration is absent from this source audit. | No live keys, database deployment or portal access were used. | Follow EXTERNAL_PROVIDER_SETUP.md and verify configuration on staging. |

The previously reported client-trusted campaign unlock path and missing achievement/giveaway/analytics consent UI are no longer current source findings. Verified progression now uses VerifiedProgress; achievement claims and giveaway participation are connected; analytics events are allowlisted and account-consented. Database behavior remains unverified without integration execution.

~~~mermaid
flowchart TD
Code[Source corrections and unit checks] --> DB{Mongo replica set available?}
DB -->|No| DBGap[Transactions remain unverified]
Code --> JDK{JDK 21 available?}
JDK -->|No| APKGap[Native compile blocked; no current APK/AAB]
Code --> Providers{Staging provider config?}
Providers -->|No| ProviderGap[Live OTP, Play and AdMob unverified]
DBGap --> Hold[Do not claim production readiness]
APKGap --> Hold
ProviderGap --> Hold
~~~
