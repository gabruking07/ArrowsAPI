# API contract verification

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04.

## Counts

- Arrows OpenAPI inventory: 93 method/path operations in server/src/openapi.ts.
- Admin operations: 43.
- Shared admin contract operations: 43, version 1.1.0.
- Shared contract artifacts: 7.
- Mongoose model exports: 41.

The checker command npm.cmd run contract:test passes with manifest checksum 06fea334945c72d6ba2faca76681eaa65aefa10c8ac78c945cb4d4e1577771ed.

## Coverage limits

Route registration drift is checked by server/src/api-route-drift.test.ts. The admin contract carries the operation and permission catalog plus request schemas. The backend OpenAPI describes 12 detailed request bodies but still uses a generic response envelope for most routes and does not describe every Zod request/error shape. Passing the contract checksum proves bundle consistency, not runtime payload compatibility or external portal compatibility.

The external KenoraTech portal repository was not inspected or modified. Portal migration and end-to-end request signing/response compatibility remain external work. See ADMIN_INTEGRATION_HANDOFF.md.

~~~mermaid
flowchart LR
Routers[Express router registrations] --> OpenAPI[93-operation API_ROUTES inventory]
OpenAPI --> Drift[Route drift test]
Admin[43 admin routes] --> Bundle[Contract v1.1.0]
Bundle --> Manifest[7 artifact manifest]
Manifest --> Check[contract:test passes]
Check --> Limit[Payload/runtime and portal compatibility still require execution]
~~~
