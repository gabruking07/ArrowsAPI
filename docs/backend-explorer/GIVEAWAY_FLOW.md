# Giveaway Flow

**Current status:** PARTIALLY IMPLEMENTED.

Admin can create/update/draw; players can view active and past entries, join and claim prizes through the game UI. A lifecycle worker activates scheduled giveaways and draws winners after the end time. Draw and prize claim use transactions. Notifications are not described as part of this lifecycle.

## Source path

server/src/modules/giveaway-routes.ts:19,28,42,109; database/models/Content.ts:15

## Current execution path

~~~mermaid
flowchart TD
Admin[Create scheduled giveaway] --> Public[GET active list]
Player[Game UI] --> List[GET active giveaways and player entries]
List --> Join[POST join; unique participant]
Worker[Lifecycle worker] --> Activate[Activate after start time]
Worker --> End[Find ended giveaways]
End --> Draw[Select winners transactionally]
Draw --> Random[crypto.randomInt winner sample]
Random --> Closed[Mark closed and audit]
Winner --> Claim[POST claim transaction]
Claim --> Prize[Wallet ledger or verified inventory]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
