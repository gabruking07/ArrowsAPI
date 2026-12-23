# Complete game and backend data flow

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

## Client and API boundary

src/game/cloud.ts centralizes cloud fetches. The Android UI reaches it through Capacitor; native purchases and AdMob stay in src/game/purchases.ts and admob.ts. Puzzle generation remains local/shared; completion submits exit order, not per-arrow network events.

~~~mermaid
flowchart LR
UI[React App.tsx] --> Cloud[src/game/cloud.ts]
Cloud -->|HTTPS JSON, bearer| API[Express app.ts]
Cloud -->|daily config/catalog| Public[Public config and catalog routes]
Cloud -->|OTP/sync/wallet/gameplay| Player[Player and gameplay modules]
Purchases[src/game/purchases.ts] --> PlayPlugin[Native Purchases plugin]
PlayPlugin -->|purchase token| Cloud
Cloud -->|productId + token| Billing[Google Play verify route]
AdMob[src/game/admob.ts] -->|reward session user/custom data| SDK[AdMob SDK]
SDK -->|signed SSV HTTPS callback| SSV[AdMob SSV route]
API -->|Mongoose transaction| DB[(MongoDB)]
Billing --> Google[Google Play Developer API]
Auth --> Resend[Resend email provider]
API -->|response and authoritative wallet| Cloud
Cloud --> UI
~~~

## Core data ownership

- Wallet balance/debt and coin mutations: Wallet plus CoinTransaction via applyWalletDelta; client snapshots do not set Wallet.
- Progress: merged PlayerProgress snapshot is explicitly client-reported-unverified except server completion facts; current unlocked-level merge remains a risk.
- Paid ownership: Purchase and Entitlement are created only after Google Play verification; RTDN and voided-purchase reconciliation can revoke.
- Legacy coins/cosmetics: migration record and inventory review status stay pending until an admin decision.
- Ad reward: AdRewardSession is pending until signed SSV callback; wallet + RewardClaim + session status commit together.

~~~mermaid
sequenceDiagram
participant App as React/Capacitor
participant Cloud as cloud.ts
participant API as Express
participant DB as MongoDB
participant Provider as Play/AdMob/Resend
App->>Cloud: action or cached puzzle completion evidence
Cloud->>API: JSON request with bearer or public payload
API->>API: middleware, auth, Zod and business rules
API->>DB: query or transaction
API->>Provider: verify/notify/send when applicable
Provider-->>API: status/callback
API->>DB: durable state and ledger
DB-->>API: committed result
API-->>Cloud: data or standard error
Cloud-->>App: state update; wallet uses server response
~~~
