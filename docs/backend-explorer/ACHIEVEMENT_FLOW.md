# Achievement Flow

**Current status:** PARTIALLY IMPLEMENTED.

Definitions/player endpoints exist; verified completion counts are evaluated transactionally and qualifying rewards auto-grant. No player claim endpoint or client display path was found.

## Source path

server/src/modules/achievement-service.ts:7; achievement-routes.ts:21,26,32; gameplay/routes.ts:105

## Current execution path

~~~mermaid
flowchart TD
VerifiedCompletion[Gameplay transaction] --> Evaluate[evaluateServerAchievements]
Evaluate --> Definition[Active supported rule]
Definition --> Threshold{Count meets threshold?}
Threshold -->|yes| Grant[Store achievement and idempotent reward]
Player[Client] --> List[GET achievements endpoints]
Player -. No claim route or UI path .-> Missing[Unconnected player experience]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
