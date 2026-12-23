# Incomplete features and verification gaps

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

This list distinguishes missing source integration from source that exists but lacks DB/provider/device evidence.

| Feature | Current source state | Outstanding work |
|---|---|---|
| Achievement lifecycle | Verified achievement reads/claims use server gameplay records; Home and claim screen are connected. | Database transaction, duplicate claim and concurrent claim tests. |
| Giveaways | Public list, account entry/history, join/claim UI and server lifecycle worker are connected. | Replica-set transaction, capacity race, multi-instance draw and device checks. |
| Analytics | Versioned event allowlist, consent persistence and Settings toggle are connected. | DB uniqueness/consent revocation and retention verification. |
| Account deletion | Profile has a confirmation flow calling the protected delete endpoint; local account queues are cleared after server success. | DB-backed deletion and retained financial/audit record review. |
| Offline completions | Player-scoped queue, batches of up to 20 and bounded jittered retries are implemented. | Process restart, account switch, permanent rejection and offline/device tests. |
| Google Play | Server verification, durable fulfillment and refund reconciliation code exists. | Live licensed test purchase, restore, acknowledgment/consumption, RTDN and refund checks. |
| AdMob SSV | Signed callback and pending reward reconciliation exist. | Configured callback/unit and test device end-to-end credit verification. |
| Mongo integration | Guarded isolated integration test exists. | ARROWS_TEST_MONGODB_URI is not configured; the test was skipped. |
| Android | Capacitor shell and native plugins are in the tree. | SDK missing; no debug APK or device run. |
| External admin portal | Contract v1.1.0 contains 43 admin operations. | External repository and UI are not modified or verified. |
| Full backend layering | Feature routers and some services exist. | Uniform controller/service/repository boundaries have not been completed. |
| OpenAPI payload detail | 93 operations are listed. | Per-route response/error schemas and full request coverage remain incomplete. |

~~~mermaid
flowchart LR
Source[Feature code exists] --> Unit[Unit tests pass]
Unit --> DB[Database integration skipped]
Unit --> Provider[Live provider checks pending]
Unit --> Android[Android SDK absent]
DB --> Incomplete[Release verification remains]
Provider --> Incomplete
Android --> Incomplete
~~~
