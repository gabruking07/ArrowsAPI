# Remaining issues

Current findings verified against repository state on 2026-12-04. Source fixes do not eliminate integration and release blockers.

| Priority | Remaining issue | Current evidence | Next required action |
|---|---|---|---|
| High | MongoDB transaction and concurrency guarantees are unverified. | The integration test skips without ARROWS_TEST_MONGODB_URI. | Run against an isolated replica set and test rollback, duplicate events, wallet concurrency, deletion and giveaway draws. |
| High | Android build and APK are unavailable. | ANDROID_HOME and ANDROID_SDK_ROOT are set to a missing directory; adb/sdkmanager are absent. | Install SDK platform/build tools, run Capacitor sync and assembleDebug, then install/test on a device. |
| High | Live provider setup is unverified. | No Resend, Google Play/RTDN or AdMob live verification was performed. | Configure credentials and test only in provider-approved staging/sandbox environments. |
| High | External admin portal compatibility is unverified. | Shared Arrows contract is now v1.1.0 with 43 operations; portal repository is outside this project. | Have the portal consume the new bundle and migrate to explicitly scoped HMAC service credentials. |
| Medium | Route/controller/service/repository separation is incomplete. | Feature routers still perform substantial validation, authorization and database orchestration. | Refactor incrementally by feature without changing collections or endpoint behavior. |
| Medium | OpenAPI response schemas are generic and request coverage is incomplete. | server/src/openapi.ts uses a generic ApiResponse for most routes. | Add per-operation request/response/error schemas and verify against Zod/controller behavior. |
| Medium | Durable worker coverage is limited. | Current workers cover Play fulfillment, voided-purchase reconciliation and giveaway lifecycle. | Add and test retention/session cleanup and other required durable work only where policy requires it. |
| Medium | The previous 650-row matrix classification is not trustworthy as a current aggregate. | Many rows reuse generic source/test evidence; historical counts were not recomputed. | Reconcile every original requirement row against current source and actual test results before publishing category totals. |
| Low | Default build output directories are not writable in this environment. | Vite and server emit returned EPERM under ignored dist paths; alternate workspace outputs succeeded. | Fix the release environment's output permissions and repeat the standard build commands. |
| External | Provider and deployment configuration is absent from this source audit. | No live keys, database deployment or portal access were used. | Follow EXTERNAL_PROVIDER_SETUP.md and verify configuration on staging. |

The previously reported client-trusted campaign unlock path and missing achievement/giveaway/analytics consent UI are no longer current source findings. Verified progression now uses VerifiedProgress; achievement claims and giveaway participation are connected; analytics events are allowlisted and account-consented. Database behavior remains unverified without integration execution.

~~~mermaid
flowchart TD
Code[Source corrections and unit checks] --> DB{Mongo replica set available?}
DB -->|No| DBGap[Transactions remain unverified]
Code --> SDK{Android SDK installed?}
SDK -->|No| APKGap[No APK or native runtime evidence]
Code --> Providers{Staging provider config?}
Providers -->|No| ProviderGap[Live OTP, Play and AdMob unverified]
DBGap --> Hold[Do not claim production readiness]
APKGap --> Hold
ProviderGap --> Hold
~~~
