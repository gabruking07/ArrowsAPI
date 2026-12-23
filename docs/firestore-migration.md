# Arrows Firestore deployment

The Arrows API uses Firestore for player saves, sessions, wallets, configuration, purchases, and background jobs. The operational collections are under `arrowsData/{ARROWS_DATA_NAMESPACE}`. Play Games account mappings use the existing Firebase identity collections.

The rollout uses the existing `arrows-api.onrender.com` service. For the Free compute plan and the Cloudflare schedule, see [Arrows deployment on Render Free](render-free-deployment.md).

## Local verification

Run these commands with the Firebase CLI and Java installed. The integration suite uses a new namespace in the local Firestore and Auth emulators.

```powershell
npm.cmd run typecheck
npm.cmd run test:unit
firebase emulators:exec --only firestore,auth --project demo-kenoratech-gaming "npm.cmd run test:integration"
```

## Render cutover

1. Prepare the production Firestore project and compare the intended player records, Play Games links and purchase entitlements with the current service. Commit `63b7f8f` contains the previous backup and reconciliation commands. This branch does not import those backups automatically.
2. In **arrows-api → Environment**, add the Firebase Admin service account JSON as the Secret File `firebase-service-account.json`. Set `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase-service-account.json` and `FIREBASE_PROJECT_ID=kenoratech-gaming`. Keep the existing Play Games, billing, email recovery, service signing and player token settings. Set `ARROWS_PLAY_GAMES_SIGN_IN=true`, `ARROWS_EMAIL_SIGN_IN_ENABLED=false`, and `ARROWS_PAID_PURCHASES_ENABLED=false` for the new release. Prepare the changes with **Save only**. [Render environment setup](https://render.com/docs/configure-environment-variables)
3. Apply the checked-in Firestore index and expiration policies to the target project. Keep Arrows data paths accessible only through the backend. [Firebase index and retention configuration](https://firebase.google.com/docs/firestore/query-data/configure-indexes-json)
4. After verifying the prepared data, set the integer field `schemaVersion` to `1` on `arrowsData/production`. The production API requires that namespace before it starts.
5. Verify `/health/ready` reports `datastore: firestore` in staging. Test a Play-installed build with an existing player and verify save recovery and purchase restoration before switching production traffic.
6. After deployment, check the live endpoint and returning-player behavior again. Remove the old Arrows `MONGODB_URI` only after those checks. Preserve access to the old database and the previous deployment for rollback. KenoraTech Admin still needs its own MongoDB connection.

## Manual player recovery

In KenoraTech Admin, open **Arrows → Players**, find the player by their public ID, and select **Inspect**. Use **Restore player progress** to enter a campaign level, a completed daily challenge date, or both. Use **Arrows → Economy** and the same player ID to add or remove coins. Each operation requires an audit reason.

The authenticated `PATCH /api/v1/admin/players/{id}/recovery` endpoint accepts the public Arrows player ID, a reason, and either a campaign `level`, a `dailyCompletion` calendar date, or both. A verified legacy email is optional. Daily challenge recovery records the completion without issuing a gameplay reward. Use the admin transactions endpoint for coin changes.

KenoraTech Admin is a separate service. These changes preserve its Arrows proxy routes and service permissions. Its own accounts and configuration are outside the Arrows data namespace.
