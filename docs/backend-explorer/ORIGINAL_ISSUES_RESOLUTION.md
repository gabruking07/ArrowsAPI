# Original issues and current source status

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

This maps prior game-facing reports to current code. It does not claim the fixes work against production accounts or the live store; no production service or database was called.

| Reported issue | Current source path | Audit result | Verification limit |
|---|---|---|---|
| Coin balance appeared as zero after logout and sign-in | Server account snapshot includes Wallet; sync response marks wallet authority as server; client sync replaces wallet from server. | Architecture now has a server wallet and transaction ledger; a source-level route exists. | Integration suite that creates a linked account and exercises persistence was skipped. Must verify with isolated DB and a real account before asserting the user-specific symptom is resolved. |
| Sign in with email before playing should open email entry | Client calls /player/auth/email/request and /verify through src/game/cloud.ts; server routes are registered. | Email OTP path is connected in source. | No UI automation or live Resend delivery test was executed. |
| Google Play Billing unavailable | src/game/purchases.ts checks native billing; server billing depends on Google Play service account and product configuration. | Client exposes an unavailable state; backend does not fake purchase success. | Android SDK unavailable; no store-installed APK, Play account or provider call tested. |
| Daily challenge should begin on December 1 | Shared generator constant is 2026-12-01 and server rejects earlier dates. | Current source matches a December 1, 2026 start date. | Source confirmed; no separate calendar UI run was performed. |
| Ad-free purchase should suppress forced ads | App restores entitlement and calls AdMob gate; server verifies remove_ads purchase. | Verified entitlement is used for normal ad gating. | Race on foreground app-open ad and mutable browser cache are listed in REMAINING_ISSUES.md. |

No ambiguous level-specific ad rule was inferred from the earlier phrase “remove add at 49 no 99”; current ad cadence is source-defined and should be reviewed separately if that phrase referred to a level threshold.

~~~mermaid
sequenceDiagram
participant U as Player
participant UI as React App
participant C as cloud.ts
participant API as Express API
participant DB as MongoDB
U->>UI: sign in or restore account
UI->>C: request/verify OTP
C->>API: email request and verify
API->>DB: resolve identity and wallet
DB-->>API: player snapshot
API-->>C: session and authoritative wallet
C-->>UI: linked account state
~~~
