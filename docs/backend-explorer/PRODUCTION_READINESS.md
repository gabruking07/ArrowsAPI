# Production readiness assessment

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Status: NOT PRODUCTION READY. This is a source and local-check assessment, not a production acceptance.

| Area | Current source state | Release condition |
|---|---|---|
| Progression/gameplay | Server verified progression and bounded gameplay batches are implemented. | Run isolated Mongo transaction, replay, fabricated progression and partial-batch tests. |
| Wallet | Server ledger, idempotency, debt repayment and wallet revision fencing are implemented. | Run replica-set concurrency and rollback tests; inspect production data before migration. |
| Authentication | Resend OTP, browser session cookies and native credential storage paths are implemented. | Verify delivery, rate limits, expiry and revocation on staging and Android devices. |
| Admin authentication | HMAC, timestamp, URL/body binding, nonce replay check and explicit key scopes are present. | Rotate deployment credentials and verify portal compatibility with contract v1.1.0. |
| Google Play and refunds | Verification, durable fulfillment and refund reconciliation source paths are present. | Verify Play API account, products, RTDN/Pub/Sub, restore and refunds in a licensed staging setup. |
| AdMob | Signed SSV and pending reward reconciliation paths are present. | Configure ad unit and callback; verify signed test callback and wallet transaction on device. |
| Achievements/giveaways | Server-side eligibility and reward claims are connected to the game UI. | Exercise DB transactions and multi-instance scheduled draw behavior. |
| Analytics/privacy | Event allowlist and account consent endpoint/UI exist; deletion action is reachable. | Review deployed retention/legal requirements and exercise deletion on staging. |
| API contract | 93 API routes; 43 admin routes covered by 43 contract operations. | Complete payload/response compatibility review; update external portal separately. |
| Web/server build | Current client build passes; backend emit passed in the prior audit. | Android native build needs JDK 21; default build-output permission issue no longer blocks the current client build. |
| Android | SDK is absent and no APK was created. | Install SDK/build tools, run Capacitor sync, debug build, installation and native plugin checks. |
| Database migration | Safe migration script defaults to dry run and rejects production apply. | Review dry-run output on a dedicated test replica set and prepare a separately approved production plan. |

The MongoDB integration test was skipped, provider credentials were not used, no production migration was run, and no Android runtime or APK was verified. See FINAL_PRODUCTION_READINESS.md and REMAINING_ISSUES.md.
