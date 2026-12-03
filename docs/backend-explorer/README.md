> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [BACKEND_REFACTORING_REPORT](BACKEND_REFACTORING_REPORT.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Arrows backend explorer

This folder documents the repository as implemented in source: the Express API, MongoDB models, Android bridge, and client requests to the backend. Diagrams use Mermaid.

## Runtime facts

The API starts in server/src/server.ts, connects MongoDB, seeds missing cosmetics, then listens. server/src/app.ts assembles middleware and mounts routes. There are 44 reachable route entries: 3 health routes, 1 direct public configuration route, 1 OpenAPI stub, and 39 mounted router routes. The public configuration router is imported but not mounted. The OpenAPI response contains empty path objects and is incomplete; use source route registrations and API_ENDPOINTS.md as runtime truth.

## Behavior boundaries and unavailable flows

- Puzzle generation and completion run in the client. The API stores reported progress and makes authoritative wallet, purchase, daily reward, inventory, redeem, and paid-entitlement decisions.
- There is no separate controller layer; route modules contain inline handlers.
- Models exist for giveaways, giveaway participants, achievements, and analytics events, but no mounted giveaway, achievement, or analytics ingestion workflow was found.
- No backend route validates ad views or grants rewarded-ad coins. The client applies those rewards locally.
- Remove-ads ownership is a Google Play entitlement used by the client to disable ads, not a separate backend service.
- MongoDB transaction support is required by multi-document workflows.
- Daily challenge dates are generated in client code. The backend stores reported completion-date keys and does not enumerate historical challenges. The current client cutoff is 2026-12-01 in src/game/puzzleGenerator.ts.

## Page map

- Architecture: [system](SYSTEM_ARCHITECTURE.md), [backend](BACKEND_ARCHITECTURE.md), [initialization](BACKEND_INITIALIZATION.md), [pipeline](BACKEND_PIPELINE.md), [Android communication](ANDROID_BACKEND_COMMUNICATION.md), [native integrations](ANDROID_NATIVE_INTEGRATIONS.md), and [environment](ENVIRONMENT_CONFIGURATION.md).
- API: [endpoints](API_ENDPOINTS.md), [workflows](API_WORKFLOWS.md), [middleware](MIDDLEWARE_FLOW.md), [controller shape](CONTROLLER_FLOW.md), [service helpers](SERVICE_LAYER_FLOW.md), [authentication](AUTHENTICATION_FLOW.md), [authorization](AUTHORIZATION_FLOW.md), [email](EMAIL_SERVICE_FLOW.md), [request/response](REQUEST_RESPONSE_FLOW.md), [errors](ERROR_HANDLING.md), and [admin](ADMIN_API_FLOW.md).
- Player and game: [player](PLAYER_WORKFLOWS.md), [game](GAME_WORKFLOWS.md), [level completion](LEVEL_COMPLETION_FLOW.md), [progress](GAME_PROGRESS_FLOW.md), [synchronization](SYNCHRONIZATION_FLOW.md), [coins/rewards](COINS_AND_REWARDS_FLOW.md), [cosmetic purchase](COSMETIC_PURCHASE_FLOW.md), [inventory](INVENTORY_FLOW.md), [redeem codes](REDEEM_CODE_FLOW.md), [in-app purchase](IN_APP_PURCHASE_FLOW.md), and [ad removal](AD_REMOVAL_FLOW.md).
- Persistence and dependencies: [database architecture](DATABASE_ARCHITECTURE.md), [relationships](DATABASE_RELATIONSHIPS.md), [operations](DATABASE_OPERATIONS.md), [model catalog](MODEL_AND_SCHEMA_CATALOG.md), [external integrations](EXTERNAL_INTEGRATIONS.md), [function graph](FUNCTION_DEPENDENCY_GRAPH.md), [file graph](FILE_DEPENDENCY_GRAPH.md), and [complete data flow](COMPLETE_DATA_FLOW.md).

Environment variable names may be documented; secret values are excluded. Only Markdown documentation in this directory is part of this task.
