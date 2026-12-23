# Frontend integration report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

The React app and visual game remain in src/App.tsx; cloud API and persistence boundaries are in src/game/cloud.ts. Current frontend paths include the giveaway screen, achievement claims and confirmed account deletion.

| Area | Current integration | Gap |
|---|---|---|
| Auth/session | OTP request/verify, browser session-cookie exchange, logout, linked identity and session management exist in cloud.ts. | No automated UI flow verification; browser session and native secure storage need device testing. |
| Wallet | Server snapshots and API responses are authoritative; spend uses idempotency key; rewards apply after backend response. | No real linked-player DB persistence test ran. |
| Offline progress | Saved progress, per-account pending sync/gameplay/analytics queues and bounded jittered retry exist. | End-to-end account switching and database retry behavior need tests. |
| Gameplay | Client sends completion evidence after local solve and flushes generated events in batches of up to 20. | No MongoDB-backed integration test ran; custom completion is submitted separately. |
| Billing/ads | Native purchase verification, pending purchases, Remove Ads restore, server ad reward session and status polling. | Live Play/AdMob not tested; app-open ad can race entitlement restore. |
| Achievements/giveaways | Client can load and claim achievements; browse/join/claim giveaways. | Device and database lifecycle behavior needs verification. |
| Analytics | Cloud module queues bounded pending events, sends batches and observes account consent; server validates event types. | Provider/reporting integration and account lifecycle require integration tests. |

~~~mermaid
sequenceDiagram
participant Screen as App.tsx
participant Cloud as game/cloud.ts
participant API as Express API
participant Local as storage repository
Screen->>Local: load/save offline progress
Screen->>Cloud: login, sync, purchase, complete or reward action
Cloud->>API: bounded request with timeout
alt API unavailable
Cloud->>Local: persist account-scoped pending event
else API success
API-->>Cloud: verified status and authoritative wallet
Cloud-->>Screen: update visible state
end
~~~
