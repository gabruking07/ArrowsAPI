> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_FOLDER_STRUCTURE](BACKEND_FOLDER_STRUCTURE.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Backend request pipeline

Middleware order is defined in server/src/app.ts.

## Flow

```mermaid
flowchart TD
  Request --> RequestId[Request ID and structured request log]
  RequestId --> Helmet[Helmet]
  Helmet --> Cors[CORS]
  Cors --> JSON[Strict JSON parser, 128 KB]
  JSON --> HTTPS{Production API request secure?}
  HTTPS -->|No| Upgrade[426 HTTPS_REQUIRED]
  HTTPS -->|Yes or non-production| GlobalLimit[API limiter]
  GlobalLimit --> RouteLimit[Path-specific limits]
  RouteLimit --> Route[Health handler or mounted API router]
  Route --> Response[Handler response]
  Route -. unmatched .-> NotFound[JSON NOT_FOUND]
  Route -. throws or rejects .-> Error[Central error handler]
```

The order is shared middleware first, then route-level player or admin authentication. Specific rate limiters are mounted on paths for email OTP, redeem, billing, admin, and daily reward; the global /api/v1 limiter applies to API paths.

Request IDs are validated or generated and returned in x-request-id. Helmet disables CSP. CORS permits configured origins, no-Origin requests, and Capacitor origins; methods are GET, POST, PATCH, DELETE, OPTIONS. Production /api/v1 traffic must be HTTPS. JSON parsing is strict and capped at 128 KB. The global /api/v1 limit is 180/minute; email request/verify/link limits are 5/15 minutes, 20/15 minutes, and 12/15 minutes; redeem is 8/minute, billing 20/minute, admin 60/minute, and daily reward claim 5/minute.

See MIDDLEWARE_FLOW.md and ERROR_HANDLING.md.

Source: [server/src/app.ts](../../server/src/app.ts).
