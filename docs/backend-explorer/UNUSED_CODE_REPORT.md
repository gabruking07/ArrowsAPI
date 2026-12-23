# Unused code and model reference report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

- Mongoose declarations counted: 41 across five grouped model files.
- A static identifier scan found zero model exports with no reference elsewhere under server/src. This is a static reference check, not proof every query path executes in production.
- The API route drift test maps router mounts and requires exact equality between registered routes and the OpenAPI manifest. All 93 method/path pairs passed; no unregistered router or manifest-only route was reported.
- A text search found no TODO, FIXME, or XXX markers in src and server/src. The shared puzzle generator has file-level TypeScript suppression; see BUILD_VERIFICATION_REPORT.md and server/src/modules/gameplay/verification.ts:1.
- Achievement and giveaway client paths are present in the current tree. Their database lifecycle and device behavior still need integration verification.

Models are grouped as player identity/session/progress; wallet/economy/rewards; shop/config/analytics/migration; operations/billing/gameplay/admin; and encrypted system settings. Full list: DATABASE_SCHEMA_CATALOG.md.

~~~mermaid
flowchart TD
ModelExports[41 mongoose.model exports] --> ReferenceScan[Static identifier scan]
ReferenceScan -->|0 zero-reference exports| Referenced[All exports referenced]
Routes[93 route registrations] --> DriftTest[Route drift test]
DriftTest -->|93 match| Manifest[OpenAPI route manifest]
~~~
