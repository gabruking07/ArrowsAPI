# Giveaway Flow

**Current status:** PARTIALLY IMPLEMENTED.

Admin can create/update/draw; players can list/join/claim. Draw and prize claim use transactions. No client path or scheduled notification/draw worker exists.

## Source path

server/src/modules/giveaway-routes.ts:19,28,42,109; database/models/Content.ts:15

## Current execution path

~~~mermaid
flowchart TD
Admin[Create scheduled giveaway] --> Public[GET active list]
Player[Authenticated player] --> Join[POST join; unique participant]
End[End date passes] --> Draw[Admin POST draw]
Draw --> Random[crypto.randomInt winner sample]
Random --> Closed[Mark closed and audit]
Winner --> Claim[POST claim transaction]
Claim --> Prize[Wallet ledger or verified inventory]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
