# Backend Refactoring Report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

**Current status:** PARTIALLY IMPLEMENTED.

A modular monolith has feature routers, grouped models, middleware and external integrations. Dedicated controller/repository/data-access layers are not consistently separated.

## Source path

server/src/app.ts:13; server/src/modules/; server/src/database/models/

## Current execution path

~~~mermaid
flowchart TD
server.ts --> app.ts
app.ts --> middleware
app.ts --> feature modules
feature modules --> model groups
billing --> Google Play
players --> Resend
rewards --> AdMob
models --> MongoDB
~~~

For consolidated implementation status and known gaps, see [BACKEND FOLDER STRUCTURE](./BACKEND_FOLDER_STRUCTURE.md).
