> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_REFACTORING_REPORT](BACKEND_REFACTORING_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Complete data flow

This diagram joins the main client, API, persistence, and third-party paths. It distinguishes locally generated gameplay from server-verified economy operations.

```mermaid
flowchart TD
  Player[Player] --> Client[React game client]
  Client --> Local[(WebView localStorage)]
  Client -->|email OTP| API[Express API]
  API --> Resend[Resend]
  Client -->|player bearer: snapshot, wallet, redeem, shop| API
  API --> DB[(MongoDB)]
  Client -->|native purchase| Play[Google Play Billing]
  Play -->|purchase token| API
  API -->|verify/acknowledge/consume| PlayAPI[Google Play Publisher API]
  API -->|purchase, wallet, ledger, entitlement| DB
  Client -->|local puzzle clear or ad reward| Local
  Local -->|client-reported progress snapshot| API
  API -->|merged progress and server wallet| Client
  Client --> Native[Capacitor plugins]
  Native --> Ads[Google Mobile Ads SDK]
  Native --> SecureStore[Android encrypted credential storage]
```

Player identities, sessions, progress, inventory, economy, configurations, and integration settings persist in MongoDB. Raw game boards and move sequences are not submitted for server validation. Wallet transactions from supported backend workflows are recorded with the wallet mutation. Admin calls use signed service headers and produce audit records on implemented mutations.

Workflow detail: PLAYER_WORKFLOWS.md, SYNCHRONIZATION_FLOW.md, COINS_AND_REWARDS_FLOW.md, and IN_APP_PURCHASE_FLOW.md.
