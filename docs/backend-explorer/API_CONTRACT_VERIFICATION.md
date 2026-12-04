# API contract verification

| Check | Result | Evidence |
|---|---|---|
| Backend method/path entries | 83 | API_ENDPOINT_CATALOG.md and server/src/openapi.ts:2 |
| Registered route versus manifest | PASS | server/src/api-route-drift.test.ts compares normalized registrations to OpenAPI; executed in unit suite. |
| Detailed OpenAPI request bodies | 7 of 83 | server/src/openapi.ts:20-27. Covers email OTP request/verify, gameplay/custom completion, billing verify, wallet spend, analytics batch. |
| Response schemas | Generic ApiResponse shared across methods | server/src/openapi.ts:36,52; nested data is additionalProperties. |
| Error response completeness | Partial | Manifest lists common 400/401/409/500 responses; handlers also return 403/404/422/426/429/503. |
| External admin shared bundle | 21 operations, 7 artifacts | npm run contract:test passed; bundle does not cover all 40 backend admin routes. |
| Live API schema/payload tests | Not run | Mongo-backed integration case skipped; no provider calls. |

Route drift passing proves registration and documented path equality, not request/response contract fidelity. Many route schemas are inline Zod objects and are not exported into OpenAPI. API status codes and response payloads vary by endpoint.

~~~mermaid
flowchart TD
Source[Express route declarations] --> Drift[Static route drift test]
Manifest[API_ROUTES + OpenAPI] --> Drift
Drift -->|83 pairs pass| Paths[Path/method coverage confirmed]
Zod[Inline Zod schemas] -->|only 7 mirrored bodies| OpenAPI
OpenAPI --> Generic[Generic response for all operations]
Generic --> Gap[Request/response drift still possible]
~~~
