# Legacy Arrows MongoDB deployment

The original Atlas setup applies to the previous Arrows API build. Follow [Arrows deployment on Render Free](render-free-deployment.md) and the [Firestore cutover guide](firestore-migration.md) for the current rollout.

The old Render revision needs `MONGODB_URI` until the Firestore replacement has been deployed and verified. Keep access to the old database and a verified backup for rollback. Commit `63b7f8f` contains the earlier Atlas setup and export tools.

KenoraTech Admin uses a separate MongoDB connection for its own accounts and settings. Keep that connection available while the portal depends on Atlas.
