# API endpoint catalog

This list is generated from server/src/openapi.ts and checked against static Express registrations by api-route-drift.test.ts. Paths use colon parameters as they appear in backend source.

Total unique method/path operations: 93. Admin operations: 43.

| Method | Path | Tag | Summary |
|---|---|---|---|
| GET | /health/live | Health | Liveness probe |
| GET | /health/ready | Health | Readiness probe |
| GET | /health | Health | Legacy readiness alias |
| GET | /api/v1/openapi.json | Health | OpenAPI contract |
| GET | /api/v1/player/auth/status | Authentication | Email authentication availability |
| POST | /api/v1/player/auth/email/request | Authentication | Request sign-in email code |
| POST | /api/v1/player/auth/email/verify | Authentication | Verify sign-in email code |
| POST | /api/v1/player/auth/browser-session | Authentication | Exchange bearer for secure browser session cookie |
| POST | /api/v1/player/auth/email/link/request | Authentication | Request email-link code |
| POST | /api/v1/player/auth/email/link/verify | Authentication | Link email identity |
| GET | /api/v1/player/identity | Player | Read linked identity |
| GET | /api/v1/player/sessions | Sessions | List active sessions |
| DELETE | /api/v1/player/sessions/:sessionId | Sessions | Revoke one session |
| POST | /api/v1/player/logout | Sessions | Revoke current session |
| POST | /api/v1/player/logout-all | Sessions | Revoke all sessions |
| GET | /api/v1/player/me | Player | Read account snapshot |
| POST | /api/v1/player/me/report | Progress | Record unverified legacy progress |
| POST | /api/v1/player/migrate | Migration | Submit legacy migration for review |
| POST | /api/v1/player/sync | Synchronization | Synchronize account progress |
| GET | /api/v1/player/daily-reward/history | Rewards | Read daily login reward history |
| POST | /api/v1/player/daily-reward/claim | Rewards | Claim daily login reward |
| POST | /api/v1/player/me/delete | Player | Delete player account |
| GET | /api/v1/wallet | Wallet | Read authoritative wallet |
| POST | /api/v1/wallet/spend | Wallet | Spend coins on game utilities |
| GET | /api/v1/coin-packages | Billing | List enabled coin packages |
| GET | /api/v1/shop/cosmetics | Cosmetics | List cosmetics |
| POST | /api/v1/shop/purchase | Cosmetics | Purchase cosmetic |
| POST | /api/v1/redeem | Rewards | Redeem code |
| POST | /api/v1/gameplay/complete | Gameplay | Submit verified gameplay completion |
| POST | /api/v1/gameplay/complete/batch | Gameplay | Submit a batch of verified gameplay completions |
| POST | /api/v1/gameplay/custom-complete | Gameplay | Submit a verified custom puzzle clear without coins |
| POST | /api/v1/ad-rewards/session | Advertisements | Create AdMob reward session |
| GET | /api/v1/ad-rewards/sessions/pending | Advertisements | List pending AdMob reward sessions |
| GET | /api/v1/ad-rewards/session/:sessionId | Advertisements | Read AdMob reward status |
| GET | /api/v1/ad-rewards/ssv | Webhooks | AdMob SSV callback |
| POST | /api/v1/billing/verify | Billing | Verify and grant Google Play purchase |
| GET | /api/v1/billing/restore | Billing | Restore active entitlements |
| POST | /api/v1/webhooks/google-play/rtdn | Webhooks | Authenticated Google Play RTDN push |
| GET | /api/v1/configuration | Configuration | Read public game configuration |
| GET | /api/v1/game/configuration | Configuration | Legacy public configuration alias |
| GET | /api/v1/achievements | Achievements | List active achievements |
| GET | /api/v1/achievements/me | Achievements | Read verified player achievements |
| POST | /api/v1/achievements/:achievementId/claim | Achievements | Claim a verified achievement reward |
| GET | /api/v1/analytics/consent | Analytics | Read account analytics consent |
| POST | /api/v1/analytics/consent | Analytics | Set account analytics consent |
| POST | /api/v1/analytics/events/batch | Analytics | Submit analytics event batch |
| GET | /api/v1/giveaways | Giveaways | List active giveaways |
| GET | /api/v1/giveaways/me | Giveaways | List player giveaway entries |
| POST | /api/v1/giveaways/:giveawayId/join | Giveaways | Join giveaway |
| POST | /api/v1/giveaways/:giveawayId/claim | Giveaways | Claim selected giveaway prize |
| GET | /api/v1/admin/overview | Admin | Read backend overview |
| GET | /api/v1/admin/health/diagnostics | Admin | Read protected runtime diagnostics |
| GET | /api/v1/admin/players | Admin | Search players |
| GET | /api/v1/admin/players/:id | Admin | Read player details |
| PATCH | /api/v1/admin/players/:id | Admin | Suspend or restore player |
| POST | /api/v1/admin/players/:id/inventory | Admin | Grant cosmetic |
| PATCH | /api/v1/admin/players/:id/inventory/:cosmeticId | Admin | Review legacy cosmetic |
| PATCH | /api/v1/admin/players/:id/migration | Admin | Review legacy coin claim |
| GET | /api/v1/admin/purchases | Admin | List purchases |
| GET | /api/v1/admin/purchases/fulfillment | Admin | List purchase finalization jobs |
| POST | /api/v1/admin/purchases/fulfillment/:id/retry | Admin | Retry failed purchase finalization |
| GET | /api/v1/admin/purchases/refunds | Admin | List Play voided purchases |
| GET | /api/v1/admin/purchases/notifications | Admin | List Play notifications |
| GET | /api/v1/admin/gameplay/risk | Admin | List gameplay risk signals |
| PATCH | /api/v1/admin/gameplay/risk/:id/review | Admin | Review gameplay risk signal |
| GET | /api/v1/admin/transactions | Admin | List wallet ledger |
| POST | /api/v1/admin/transactions | Admin | Adjust wallet with audit |
| GET | /api/v1/admin/coin-packages | Admin | Read coin packages |
| PATCH | /api/v1/admin/coin-packages/:productId | Admin | Update coin package |
| GET | /api/v1/admin/cosmetics | Admin | List cosmetics |
| POST | /api/v1/admin/cosmetics | Admin | Create cosmetic |
| PATCH | /api/v1/admin/cosmetics/:id | Admin | Update cosmetic |
| GET | /api/v1/admin/redeem-codes | Admin | List redeem codes |
| POST | /api/v1/admin/redeem-codes | Admin | Create redeem code |
| PATCH | /api/v1/admin/redeem-codes/:id | Admin | Update redeem code |
| GET | /api/v1/admin/configuration | Admin | Read configuration history |
| PATCH | /api/v1/admin/configuration | Admin | Publish configuration |
| GET | /api/v1/admin/configuration/draft | Admin | Read configuration draft |
| PUT | /api/v1/admin/configuration/draft | Admin | Save configuration draft |
| POST | /api/v1/admin/configuration/draft/publish | Admin | Publish configuration draft |
| POST | /api/v1/admin/configuration/rollback/:version | Admin | Publish a prior configuration version |
| GET | /api/v1/admin/billing-settings | Admin | Read billing configuration status |
| PATCH | /api/v1/admin/billing-settings | Admin | Update billing configuration |
| DELETE | /api/v1/admin/billing-settings | Admin | Disable billing configuration |
| GET | /api/v1/admin/achievements | Admin | Read achievements |
| POST | /api/v1/admin/achievements | Admin | Create achievement |
| PATCH | /api/v1/admin/achievements/:achievementId | Admin | Update achievement rule |
| GET | /api/v1/admin/analytics/summary | Admin | Read analytics summary |
| GET | /api/v1/admin/giveaways | Admin | Read giveaways |
| POST | /api/v1/admin/giveaways | Admin | Create giveaway |
| PATCH | /api/v1/admin/giveaways/:giveawayId | Admin | Update giveaway |
| POST | /api/v1/admin/giveaways/:giveawayId/draw | Admin | Select giveaway winners |
| GET | /api/v1/admin/giveaways/:giveawayId/participants | Admin | List giveaway participants |

Every route's actual request validation is in its owning module. The OpenAPI manifest currently has 12 detailed request bodies; many operations still omit a request schema and most responses use a generic envelope. See API_CONTRACT_VERIFICATION.md before treating this as a complete client contract.

~~~mermaid
flowchart LR
Client[Game client] --> Player[Player/auth/sync routes]
Client --> Gameplay[Gameplay and ad reward routes]
Client --> Economy[Wallet, shop, redeem, billing]
Client --> Content[Config, achievements, analytics, giveaways]
Portal[External admin server] --> Admin[43 HMAC admin operations]
Webhooks[AdMob SSV and Play RTDN] --> Hooks[Provider callback routes]
~~~
