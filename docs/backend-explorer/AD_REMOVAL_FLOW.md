> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [PURCHASE_LIFECYCLE](PURCHASE_LIFECYCLE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Ad removal flow

Ad removal is a one-time in-app purchase identified by the remove_ads product. The server grants the entitlement only after Google Play verification. The client uses the entitlement to disable ad presentation.

```mermaid
flowchart TD
  Buy[Native purchase] --> Token[Google Play purchase token]
  Token --> Verify[POST /api/v1/billing/verify]
  Verify --> Entitlement[(Entitlement: remove_ads)]
  Entitlement --> Restore[GET /api/v1/billing/restore]
  Entitlement --> Snapshot[Player snapshot]
  Restore --> Client[Client adsRemoved state]
  Snapshot --> Client
  Client --> Cache[Verified local cache]
  Client --> AdMob[Disable banner, interstitial, rewarded ads]
```

On verification, the backend stores an active entitlement and acknowledges the Play purchase. Restore returns active entitlements. The client also stores a verified cache and rechecks cloud entitlements during player sync. Local legacy claims do not create this entitlement. Rewarded ad coins and ad-view verification are client-side; no backend ad reward endpoint exists.

See IN_APP_PURCHASE_FLOW.md and EXTERNAL_INTEGRATIONS.md.

Source: [client remove-ads handling](../../src/App.tsx), [AdMob service](../../src/game/admob.ts), [purchase verification](../../server/src/modules/billing/routes.ts), and [restore route](../../server/src/modules/billing/routes.ts).
