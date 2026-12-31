# Arrows deployment on Render Free

The Android app and KenoraTech Admin call the Arrows API at `https://arrows-api.onrender.com`. The API stores game data in MongoDB using `MONGODB_URI`. A Cloudflare Worker can send a lightweight health request to keep the free service responsive.

## Configure the API

Set `MONGODB_URI` to the MongoDB database used by this deployment. Set the required player token pepper, configuration encryption key, admin service keys, CORS origins, and optional email and billing credentials in Render environment settings. Do not put server secrets in the Android app.

## Verify the deployment

| Endpoint | Expected result |
| --- | --- |
| `/health/live` | HTTP 200 while the process is running |
| `/health/ready` | HTTP 200 with `database` set to `connected` |
| `/api/v1/player/auth/status` | Reports configured sign-in providers |

Keep MongoDB backups and verify recovery procedures through MongoDB Atlas before production releases.
