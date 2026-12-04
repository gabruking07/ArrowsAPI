# Incomplete features and disconnected paths

| Feature | Implemented path | Missing or partial part | Status |
|---|---|---|---|
| Achievement player experience | Admin definitions; server evaluates verified completion counts and auto-grants coin rewards; GET list/player endpoints. | No player claim endpoint; frontend cloud module/App has no request/display integration found. | PARTIALLY IMPLEMENTED |
| Giveaway player experience | GET list, POST join and claim; admin CRUD/draw; transaction for prize claim. | No frontend API/UI path; no durable scheduler to transition/draw or notify. | PARTIALLY IMPLEMENTED |
| Analytics governance | Authenticated batch endpoint; event idempotency; scalar property limits and 90-day TTL. | No event type allowlist or consent state found. | PARTIALLY IMPLEMENTED |
| Gameplay batch synchronization | Local pending queue sends individual completion endpoints. | No /gameplay/complete/batch route; no partial batch response contract. | NOT IMPLEMENTED |
| Achievement claim route | Auto reward path exists in achievement service. | No POST /achievements/claim or client claim operation. | NOT IMPLEMENTED |
| Full durable job set | Google Play consume/ack worker and voided purchase polling. | No ad callback recovery worker, wallet audit scheduler, giveaway processing worker, expired session worker or retention worker. | PARTIALLY IMPLEMENTED |
| General database migration framework | DatabaseMigration model and one guarded wallet debt migration. | No ordered migration registry/runner or rollback strategy. | PARTIALLY IMPLEMENTED |
| API schemas | 83 OpenAPI method/path entries; route drift test. | Only 7 detailed request schemas and a generic response schema. | PARTIALLY IMPLEMENTED |
| External admin portal | HMAC backend routes, permission map and shared versioned contract. | Portal repository is outside scope; contract has 21 operations vs 40 backend admin routes. | BLOCKED FOR PORTAL INTEGRATION |
| Android APK build | Capacitor app and registered secure storage/frame rate plugins. | Local Android SDK missing; current build not verified. | BLOCKED |

No placeholder/TODO/FIXME marker was found in application source by the current text scan. That does not prove every route is used by the UI.

~~~mermaid
flowchart LR
API[Backend feature routes] -->|achievement list only| A[Achievements]
API -->|giveaway list join claim| G[Giveaway]
UI[App and cloud.ts] -->|no request path found| A
UI -. no request path found .-> G
Queue[Pending completion queue] -->|one at a time| Complete[/gameplay/complete]
Queue -. no batch endpoint .-> Missing[Batch sync gap]
~~~
