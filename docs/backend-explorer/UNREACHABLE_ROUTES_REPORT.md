# Route registration and reachability report

- OpenAPI route manifest operations: 93.
- Static route registrations mapped by server/src/api-route-drift.test.ts: 93 expected to match.
- Test result: the method/path sets matched with no unknown routers, missing manifest entries or manifest-only entries.
- This check verifies static registration/mount-path equality. It does not execute every route, validate provider configuration or prove UI reachability.
- The client has achievement list/claim and giveaway list/join/claim paths; gameplay completion batches are also connected. Full end-to-end UI/device reachability remains unverified.

~~~mermaid
flowchart LR
RouterSources[Express route source files] --> MountMap[Static router mount map]
MountMap --> Registered[Registered method/path set]
OpenAPI[API_ROUTES manifest] --> Documented[Documented method/path set]
Registered --> Compare[api-route-drift.test.ts]
Documented --> Compare
Compare -->|93 equals 93| Result[No static route drift]
~~~
