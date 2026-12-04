# Achievement Flow

**Current status:** PARTIALLY IMPLEMENTED.

Achievement progress is evaluated from server-verified completions. Player list and claim endpoints are connected to the game UI; claimable rewards are credited through the wallet ledger with authoritative balance and revision. Admin routes manage definitions.

## Source path

server/src/modules/achievement-service.ts:7; achievement-routes.ts:21,26,32; gameplay/routes.ts:105

## Current execution path

~~~mermaid
flowchart TD
VerifiedCompletion[Gameplay transaction] --> Evaluate[evaluateServerAchievements]
Evaluate --> Definition[Active supported rule]
Definition --> Threshold{Count meets threshold?}
Threshold -->|yes| Unlock[Store server achievement state]
Player[Game UI] --> List[GET achievements/me]
List --> Claimable[Show eligible claim]
Claimable --> Claim[POST achievement claim]
Claim --> Ledger[Idempotent wallet ledger credit]
Ledger --> Balance[Return balance and revision]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
