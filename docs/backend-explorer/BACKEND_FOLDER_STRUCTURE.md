# Current backend folder structure

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

The backend is a feature-oriented modular monolith, but it is not a fully separated controller/service/repository architecture. Most Express route handlers contain validation and orchestration inline.

~~~text
server/src/
  app.ts                 Express middleware, health, mounts, errors
  server.ts              Mongo connect, insert-only seed calls, workers, shutdown
  config/env.ts          Zod environment validation
  database/models/       Five grouped schema files; 41 Mongoose models
  middleware/            Player bearer and admin HMAC auth
  modules/
    players/             OTP, sessions, progress sync, daily reward
    economy/             Wallet routes and transaction ledger
    gameplay/            Completion evidence verification/reward commit
    billing/             Play verification, RTDN, refunds, jobs
    rewards/             AdMob SSV
    cosmetics/           Catalog and shop
    redeem-codes/        Redemption
    configuration/       Public config and admin publication
    achievement-*.ts     Achievement evaluation/routes
    analytics-routes.ts  Event batch ingestion
    giveaway-routes.ts   Giveaway routes
  routes/admin.ts        Admin overview, players, migration and operations
  scripts/               Index check, two guarded migrations, wallet audit and catalog tools
  openapi.ts              Route manifest and partial OpenAPI
~~~

Not present as dedicated folders: controllers, repositories, database connection/index/migration/transaction modules. The actual implementation calls models from route files and uses a few focused service functions.

~~~mermaid
flowchart TD
Server[server.ts] --> App[app.ts]
App --> Middleware[middleware]
App --> FeatureModules[feature modules]
FeatureModules --> Models[database/models]
FeatureModules --> External[Resend, Google Play, AdMob]
Models --> Mongo[(MongoDB)]
Scripts[scripts] --> Models
~~~
