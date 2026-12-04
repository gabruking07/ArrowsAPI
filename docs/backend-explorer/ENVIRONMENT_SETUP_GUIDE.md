# Environment Setup Guide

**Current status:** IMPLEMENTED — EXTERNAL CONFIGURATION REQUIRED.

Zod validates backend environment names and safe examples exist. Live provider config and deployment-side key rotation were not verified.

## Source path

server/src/config/env.ts:5; secret/server/.env.example; secret/frontend/.env.example

## Current execution path

~~~mermaid
flowchart LR
SecretStore[Deployment secret store] --> Env[Zod validation]
Env --> API[Backend]
ClientBuild[VITE_ARROWS_API_URL] --> Vite[Frontend build]
Env --> Provider[Resend, Play and Pub/Sub]
~~~

For consolidated implementation status and known gaps, see [ENVIRONMENT REQUIREMENTS](./ENVIRONMENT_REQUIREMENTS.md).
