# Player authentication

Player sign-in is handled by the Arrows API. The current app offers email one-time codes; Google sign-in has been removed from the app. The API keeps its Google OAuth routes for compatibility with older installed app versions, and existing linked identity records are preserved. Phone sign-in is disabled.

## Email codes

The server generates a six-digit code, stores only its keyed hash in MongoDB, and sends the code with Resend. Configure `RESEND_API_KEY` and `EMAIL_OTP_FROM` in the server environment. The sender must belong to a verified Resend domain.

## Legacy Google sign-in support

New app builds do not offer Google sign-in and do not require a Google client ID. The server retains Google OAuth verification for older app versions that still include the Google sign-in flow. Keep `GOOGLE_OAUTH_WEB_CLIENT_ID` configured until older app builds are no longer in use.

For older app builds, a Google OAuth **Web application** client ID is required in both environments:

```env
# App root .env, needed only to build older app versions with Google sign-in
VITE_GOOGLE_WEB_CLIENT_ID=your-web-client-id.apps.googleusercontent.com

# Arrows API server/.env and Render environment
GOOGLE_OAUTH_WEB_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
```

For Android, older app versions also require an Android OAuth client using package name `com.arrows.puzzle` and the SHA-1 certificate fingerprints for each build key (debug and Play App Signing). The app uses the Web client ID to request an ID token. The API verifies that token before creating or linking a player. Firebase is not used for sign-in.

Email OTP is the sign-in method offered by current app builds.

## Account linking and old accounts

Google identities linked by older app versions remain as compatibility mappings; this change does not delete those identities or player saves. Players can continue on devices with an existing session, use a recovery code, or use email sign-in when the email sender is configured. Phone OTP routes and SMS configuration are no longer used.

Email codes expire after 10 minutes, have a one-minute resend cooldown, and allow at most five verification attempts. API-level request limits also apply.
