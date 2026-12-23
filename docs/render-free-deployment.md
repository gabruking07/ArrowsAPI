# Arrows deployment on Render Free

The Android app and KenoraTech Admin use `https://arrows-api.onrender.com`. The Arrows API runs on Render. The Firestore release stores game data in Firebase. The Cloudflare Worker sends a small health request to Render every 10 minutes.

The Worker and Firestore build are available in the repository. Use the Cloudflare Cron Events and the API checks below to verify what is active in production.

## Keep the API warm on the free plan

1. Check the Render workspace's free instance usage. Render grants **750 hours per calendar month** across all free web services. Arrows can use **744 hours in a 31-day month** if it stays awake throughout the month. If KenoraTech Admin shares the same workspace, its free hours count toward the same limit. Render suspends free web services for the remainder of the month if the allowance is exhausted. [Render free service limits](https://render.com/docs/free#monthly-usage-limits)
2. Open the [Cloudflare health-check setup](../ops/render-health-check/README.md) and deploy the Worker on Workers Free. Its cron schedule uses `*/10 * * * *` and calls `/health/live`. Check Cloudflare's Cron Events after deployment. Plan limits and service restarts can still interrupt availability. [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
3. Check Render's usage again after the schedule starts. If the shared allowance is too small for both services, disable the schedule before it exhausts the workspace quota.

## Switch only the Arrows API to Firestore

1. Back up and verify the existing data. Decide which player saves, identities and purchase entitlements to carry forward. The new API does not automatically import Atlas data. The [Firestore cutover guide](firestore-migration.md) covers the readiness marker and rollback.
2. In Render, open **arrows-api → Environment**. Set up the Firebase service account under **Secret Files**, set `GOOGLE_APPLICATION_CREDENTIALS` to its path, and confirm the flags and credentials listed in the [Firestore cutover guide](firestore-migration.md). Use **Save only** while preparing. [Render environment settings](https://render.com/docs/configure-environment-variables)
3. After Firestore is ready, deploy the tested Firestore build to `arrows-api`. Confirm the health, sign-in, and billing status endpoints below. Recheck a returning player's save and an existing purchase entitlement. Verify the admin recovery controls after the admin portal is deployed.
4. Remove `MONGODB_URI` from **arrows-api** after that verification. The separate KenoraTech Admin service still uses MongoDB for its own accounts and settings, so keep its connection and Atlas available.

| Endpoint | Expected after the Arrows cutover |
| --- | --- |
| `/health/live` | HTTP 200 |
| `/health/ready` | HTTP 200 with `"datastore":"firestore"` |
| `/api/v1/player/auth/play-games/status` | `enabled: true` and `gameplaySignIn: true` |
| `/api/v1/billing/status` | `purchasesEnabled: false` |

## Which Android bundle to use

Keeping the same Render URL means the Cloudflare schedule and the database switch require no Android release. Players updating from the email sign-in build need the Play Games update. Use signed **1.1 (version code 4)** if it is already built locally and its version code is available in Play Console. Upload it to Internal testing first. If it is already on the track, use the existing release. See the [Android release build guide](backend-explorer/ANDROID_RELEASE_BUILD_GUIDE.md).

Coordinate the email sign-in cutoff with the Android rollout. Once `ARROWS_EMAIL_SIGN_IN_ENABLED=false` is live, older builds that only offer email sign-in can no longer create a new email session. Version 4 can recover an old save using Play Games and a verified legacy email.

Version 4 pauses checkout for coin packs and Remove Ads, with purchase restoration still available. For older installed builds, deactivate the active purchase options in Play Console to stop new charges. [Google Play purchase options](https://support.google.com/googleplay/android-developer/answer/16430488?hl=en#activate-deactivate)
