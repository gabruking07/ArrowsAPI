> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [API_COMPATIBILITY_REPORT](API_COMPATIBILITY_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Request and response flow

The API accepts JSON and returns JSON envelopes. Player-protected requests carry a bearer credential; admin requests carry signed X-Kt headers. Public reads and OTP sign-in requests omit player authentication.

```mermaid
sequenceDiagram
  participant Client
  participant Express
  participant Middleware
  participant Handler
  participant DB as MongoDB or integration
  Client->>Express: method, path, JSON body, headers
  Express->>Middleware: request ID, security, CORS, parser, HTTPS, limits
  Middleware->>Handler: route and auth checks pass
  Handler->>DB: read/write or external verification
  DB-->>Handler: result or error
  Handler-->>Express: JSON data or error envelope
  Express-->>Client: status, JSON, x-request-id
```

JSON bodies are limited and strict. Successful routes generally wrap content in data; error routes return error code and message, sometimes with requestId. Response fields vary by operation. The cloud client parses response JSON and converts non-success responses into user-facing errors. A caller can provide a valid x-request-id; otherwise the server creates one.

See BACKEND_PIPELINE.md and ERROR_HANDLING.md.
