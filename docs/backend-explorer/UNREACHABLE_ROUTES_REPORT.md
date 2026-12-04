# Route registration and reachability report

- OpenAPI route manifest operations: 83.
- Static route registrations mapped by server/src/api-route-drift.test.ts:21: 83 expected to match.
- Test result: passed during npm run test:unit; zero unknown routers, missing manifest entries, or manifest-only entries.
- This check verifies static registration/mount path equality. It does not execute every route, validate provider configuration, or prove UI reachability.
- Requirement gaps remain separate from unreachable routes: no /gameplay/complete/batch, no achievement claim endpoint, and no client call paths for achievements/giveaways were found.

~~~mermaid
flowchart LR
RouterSources[Express route source files] --> MountMap[Static router mount map]
MountMap --> Registered[Registered method/path set]
OpenAPI[API_ROUTES manifest] --> Documented[Documented method/path set]
Registered --> Compare[api-route-drift.test.ts]
Documented --> Compare
Compare -->|83 equals 83| Result[No static route drift]
~~~
