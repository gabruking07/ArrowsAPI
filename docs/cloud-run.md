# Host the Arrows API on Cloud Run

For the current rollout on the existing API URL, use [Arrows deployment on Render Free](render-free-deployment.md). This guide applies to a future hosting move. The warm Cloud Run configuration below incurs compute charges while idle.

The Arrows API can run in the existing `kenoratech-gaming` Google Cloud project with the same Firestore database and Play Games integration. Prepare the Firestore production data and `arrowsData/production` readiness document before deploying against production. [Firestore cutover](firestore-migration.md)

## Deploy the API

1. Choose a Cloud Run region near Firestore. Configure a dedicated Cloud Run service account with Firestore read and write permissions and access to the specific Secret Manager secrets the service uses. The Firebase SDK uses the Cloud Run service identity for credentials. [Cloud Run service identity](https://docs.cloud.google.com/run/docs/securing/service-identity)
2. Copy the existing values for `PLAYER_TOKEN_PEPPER`, `CONFIG_ENCRYPTION_KEY`, `PLAY_GAMES_SERVER_CLIENT_SECRET`, and whichever of `ADMIN_SERVICE_KEYS` or `ADMIN_SERVICE_SECRET` the API uses into Secret Manager. Include the existing Resend and Play Billing credentials if configured. Matching values preserve account sessions, stored settings and admin request signing. [Cloud Run secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets)
3. Set `FIREBASE_PROJECT_ID=kenoratech-gaming`, `ARROWS_PLAY_GAMES_SIGN_IN=true`, `ARROWS_PAID_PURCHASES_ENABLED=false`, `PLAY_GAMES_APPLICATION_ID=249704517758`, and the existing `PLAY_GAMES_SERVER_CLIENT_ID`, `FIREBASE_ANDROID_APP_ID`, admin permissions and `CORS_ORIGINS`. Leave `GOOGLE_APPLICATION_CREDENTIALS` unset for the Cloud Run service identity.
4. From the Arrows repository root, check the source upload with `gcloud meta list-files-for-upload` and deploy the Dockerfile with `gcloud run deploy arrows-api --project kenoratech-gaming --region REGION --source . --min 1 --no-cpu-throttling`, passing the service account, environment and secret mappings. Enable unauthenticated invocation at the Cloud Run layer so the Android app can reach the API. The existing Arrows routes still enforce their own player and admin authentication. [Deploy from source](https://docs.cloud.google.com/run/docs/deploying-source-code)
5. Confirm the deployed service has one or more minimum instances at the service level and uses instance-based billing. Cloud Run keeps an instance available during idle periods and gives the receipt, refund and giveaway workers CPU between requests. Google bills for idle time and can restart individual instances for maintenance. [Minimum instances](https://docs.cloud.google.com/run/docs/configuring/min-instances) · [Cloud Run billing settings](https://docs.cloud.google.com/run/docs/configuring/billing-settings)

## Switch traffic

1. At the new HTTPS origin, verify `/health/ready` returns HTTP `200` with `datastore` set to `firestore`. Check Play Games sign-in, a saved player’s progress, the admin proxy and existing purchase restoration on a Play-installed internal build.
2. Set the Android build’s `VITE_ARROWS_API_URL` and the portal’s `ARROWS_API_URL` to the new origin. Build and roll out a new AAB because the existing AABs contain the Render hostname.
3. If Google Play real-time developer notifications or AdMob server-side verification are configured, update their callback URLs. Keep the Pub/Sub push token audience and `GOOGLE_PUBSUB_PUSH_AUDIENCE` in sync.
4. Check for remaining requests to `arrows-api.onrender.com` before retiring the Render service. Installed builds that still use that hostname need the old service or a forwarding service on that hostname.

This move covers the Arrows game API. KenoraTech Admin can continue to run wherever it is hosted and use the new Arrows API URL.
