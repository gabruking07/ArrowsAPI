> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_OBSERVABILITY](BACKEND_OBSERVABILITY.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Error handling

The Express app has a JSON not-found handler and a final error middleware. Route handlers also return workflow-specific statuses and codes for expected conflicts and validation failures.

```mermaid
flowchart TD
  Failure[Route or middleware failure] --> Expected{Known business or validation case?}
  Expected -->|Yes| RouteError[Route response: 4xx or service error]
  Expected -->|No| Central[Central error middleware]
  Central --> Duplicate{Mongo duplicate key?}
  Duplicate -->|Yes| Conflict[409 DUPLICATE]
  Duplicate -->|No| Status[Preserve status below 500; otherwise 500]
  Status --> Internal[Generic INTERNAL_ERROR]
  RouteError --> Envelope[JSON error envelope]
  Conflict --> Envelope
  Internal --> Envelope
```

Not-found responses contain NOT_FOUND and requestId. Duplicate key errors at the final handler become 409 DUPLICATE. Other unhandled errors return a generic INTERNAL_ERROR message; server details are not exposed there. Routes may return specific codes such as player auth required, insufficient funds, already redeemed, purchase invalid, or upstream Play unavailable. Request IDs are included in response headers and structured request logs.

Express 5 forwards rejected async handlers to error middleware. CORS callback errors reach the final handler and should not be documented as a dedicated CORS status response. See REQUEST_RESPONSE_FLOW.md.
