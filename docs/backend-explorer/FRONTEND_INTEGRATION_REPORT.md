# Frontend integration report

The existing React app and visual game remain in src/App.tsx; cloud API and persistence boundaries are in src/game/cloud.ts. This audit did not change frontend code.

| Area | Current integration | Gap |
|---|---|---|
| Auth/session | OTP request/verify, credential storage, logout, linked identity and session requests exist in cloud.ts. | No automated UI flow verification; browser bearer storage remains localStorage. |
| Wallet | Server snapshots and API responses are authoritative; spend uses idempotency key; rewards apply after backend response. | No real linked-player DB persistence test ran. |
| Offline progress | Saved progress, per-player pending sync/gameplay/analytics queues and exponential retry exist. | No jitter; gameplay flush is sequential; pending queues are not removed on logout, though keyed per player. |
| Gameplay | Client sends completion evidence after local solve; no per-arrow API request. | No batch completion API; challenge progression can be uploaded as client-reported state. |
| Billing/ads | Native purchase verification, pending purchases, Remove Ads restore, server ad reward session and status polling. | Live Play/AdMob not tested; app-open ad can race entitlement restore. |
| Achievements/giveaways | Backend endpoints exist. | No corresponding client paths found in cloud.ts/App.tsx. |
| Analytics | Cloud module queues at most 200 pending events and submits batches of up to 50. | No consent flow or event-name allowlist found. |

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
