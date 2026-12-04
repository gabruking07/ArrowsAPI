# Ad Removal Flow

**Current status:** PARTIALLY IMPLEMENTED.

Rewarded coin sessions are server-created, passed to AdMob SSV, and credited through the ledger after signature checks. Remove Ads uses verified entitlement restore; async foreground race remains.

## Source path

server/src/modules/rewards/admob-ssv.ts:41,63,97; src/game/cloud.ts:91; src/App.tsx:1013; src/game/admob.ts:399

## Current execution path

~~~mermaid
flowchart TD
Player[Linked player] --> Session[Create server reward session]
Session --> SDK[AdMob ad with user/custom data]
SDK --> Callback[Signed SSV callback]
Callback --> Verify[Verify signature and session]
Verify --> Txn[Wallet ledger + RewardClaim transaction]
Txn --> State[Read credited status]
~~~

For consolidated implementation status and known gaps, see [SECURITY VERIFICATION REPORT](./SECURITY_VERIFICATION_REPORT.md).
