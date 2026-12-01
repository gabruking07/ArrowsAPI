# Player authentication

Player sign-in is handled by the Arrows API. The profile offers email one-time codes and Google OAuth. Phone sign-in is disabled.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure `RESEND_API_KEY` and `EMAIL_OTP_FROM` in the server environment. The sender must belong to a verified Resend domain.

## Google sign-in

Create a Google OAuth **Web application** client ID in Google Cloud Console. Set the same ID in both environments:

```env
# App root .env, used when building the web app or APK
VITE_GOOGLE_WEB_CLIENT_ID=your-web-client-id.apps.googleusercontent.com

# Arrows API server/.env and Render environment
GOOGLE_OAUTH_WEB_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

For Android, also create an Android OAuth client using package name `com.arrows.puzzle` and the SHA-1 certificate fingerprints for each build key (debug and Play App Signing). The Android client ID is registered in Google Cloud Console; the app uses the Web client ID to request an ID token. The API verifies that token with Google before creating or linking a player. Firebase is not used for sign-in.

Google OAuth does not send email codes. Email OTP remains available separately, and a player can link both methods to the same account.

## Account linking and old accounts

Google sign-in can reconnect a previously linked Google account. A verified Google email that matches an existing email identity opens that player account. Older provider identity rows remain as compatibility mappings; removing phone sign-in does not delete those rows or player saves. Phone OTP routes and SMS configuration are no longer used.

Email codes expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.
