# Integration Test Report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** BLOCKED.

The Mongo-backed integration test is gated by ARROWS_TEST_MONGODB_URI and was skipped. No live database calls were made.

## Source path

server/src/player-api.integration.test.ts:9; TEST_EXECUTION_REPORT.md

## Current execution path

~~~mermaid
flowchart TD
Test[Integration test command] --> Env{ARROWS_TEST_MONGODB_URI set?}
Env -->|no| Skip[Skipped without DB connection]
Env -->|yes| Isolated[Use random arrows_test database]
Isolated --> Drop[Drop only that test database]
~~~

For consolidated implementation status and known gaps, see [TEST EXECUTION REPORT](./TEST_EXECUTION_REPORT.md).
