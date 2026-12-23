# Arrows environment setup

Use [Arrows deployment on Render Free](../render-free-deployment.md) for the rollout order. For local development, start from the [server environment example](../../secret/server/.env.example) and [frontend environment example](../../secret/frontend/.env.example). In Render, use **arrows-api → Environment**.

| Setting | Value or source |
| --- | --- |
| `NODE_ENV` | `production` on Render |
| `FIREBASE_PROJECT_ID` | `kenoratech-gaming` |
| `GOOGLE_APPLICATION_CREDENTIALS` | `/etc/secrets/firebase-service-account.json` when the Secret File has that name |
| `ARROWS_PLAY_GAMES_SIGN_IN` | `true` |
| `ARROWS_EMAIL_SIGN_IN_ENABLED` | `false` |
| `ARROWS_PAID_PURCHASES_ENABLED` | `false` during the purchase pause |
| `PLAY_GAMES_APPLICATION_ID` | `249704517758` |
| `PLAY_GAMES_SERVER_CLIENT_ID` and `PLAY_GAMES_SERVER_CLIENT_SECRET` | Play Games game server's web OAuth client ID and secret |
| `FIREBASE_ANDROID_APP_ID` | Firebase Android app ID for `com.arrowslogicescape.game` |
| `PLAYER_TOKEN_PEPPER`, `CONFIG_ENCRYPTION_KEY`, and admin service keys | Preserve the existing values for sessions, encrypted settings and portal request signing |
| `RESEND_API_KEY` and `EMAIL_OTP_FROM` | Preserve for legacy email recovery |
| `VITE_ARROWS_API_URL` | `https://arrows-api.onrender.com` in the Android build environment |

The Cloudflare Worker uses the public liveness endpoint. Service credentials belong in the server environment and Render Secret Files.
