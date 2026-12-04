# Analytics Flow

**Current status:** PARTIALLY IMPLEMENTED.

Authenticated batches cap at 50, deduplicate by player/event id, bound scalar properties and strip suspicious keys. Event type is not allowlisted; 90-day TTL is declared.

## Source path

server/src/modules/analytics-routes.ts:8,13; database/models/Content.ts:30; src/game/cloud.ts:194,207

## Current execution path

~~~mermaid
flowchart TD
Client[Cloud event queue] --> Batch[POST up to 50 events]
Batch --> Validate[Zod schema and scalar limits]
Validate --> Filter[Remove restricted property keys]
Filter --> Upsert[Bulk upsert by playerId + eventId]
Upsert --> TTL[90-day TTL retention]
Validate -. eventType not allowlisted .-> Risk[Cardinality gap]
~~~

For consolidated implementation status and known gaps, see [INCOMPLETE FEATURES](./INCOMPLETE_FEATURES.md).
