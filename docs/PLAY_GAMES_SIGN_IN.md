# Google Play Games player sign-in

Arrows Android uses Play Games Services v2 to obtain a short-lived server authorization code. The game server exchanges that code with Google and asks the Play Games API for the player ID. The Android app never sends a player ID as proof of identity.

## Google Play Console setup

1. Open the Arrows game in Google Play Console and set up Play Games Services for the package `com.arrowslogicescape.game`.
2. Copy the numeric Play Games Services project ID.
3. Create the Play Games **game server** OAuth credential. Use its Web client ID and client secret below. The Android app and game server must use that same Web client ID.
4. Associate the Android app signing certificate SHA-1 fingerprints used for your internal test and Play release tracks with the Play Games Android credential. Add tester accounts to the Play Games Services test configuration.

## Game server environment

Set these in `secret/server/arrows.env` locally and in the Arrows API host environment:

```env
PLAY_GAMES_WEB_CLIENT_ID=your-game-server-web-client-id.apps.googleusercontent.com
PLAY_GAMES_WEB_CLIENT_SECRET=your-game-server-web-client-secret
```

Keep the client secret on the server. Do not put it in the Android app, client environment, or Admin UI.

## Android build environment

Set these before syncing/building the Android app:

```text
ARROWS_PLAY_GAMES_PROJECT_ID=your-numeric-play-games-project-id
ARROWS_PLAY_GAMES_WEB_CLIENT_ID=your-game-server-web-client-id.apps.googleusercontent.com
```

The Web client ID must exactly match `PLAY_GAMES_WEB_CLIENT_ID` on the game server. The project ID and client ID are added to Android resources during Gradle configuration.

After changing these values, sync the web client into Android and build a new APK/AAB. Google Play Games sign-in is available in the Android app; web builds continue to use the configured email sign-in flow.

## Sign-in failure checks

- The Android screen now shows Google's status code when the native Play Games task fails. If sign-in completes without an authenticated result, confirm that the user completed the prompt and has an active Play Games profile.
- For an unpublished build, add the testing Google account to the Play Games Services testers. Associate the SHA-1 fingerprint for the certificate that signed the installed APK/AAB with the Android OAuth credential. Internal-test Play installs use the Play App Signing certificate; locally installed APKs use their APK signing certificate.
- Confirm that `PLAY_GAMES_WEB_CLIENT_ID` and `PLAY_GAMES_WEB_CLIENT_SECRET` are set on the API host, and that the server client ID exactly matches `ARROWS_PLAY_GAMES_WEB_CLIENT_ID` used for the Android build. The server secret must remain server-side.
- The Profile screen checks `/api/v1/player/auth/status`; if the API explicitly reports Play Games unconfigured, the sign-in/link action is disabled and the local save remains available. A network timeout leaves the action available for retry.
- Confirm the Play Games Services project is linked to the same Play app package and is published or enabled for the tester track. Authentication can fail before the server exchange if the account, certificate or game-service setup is wrong.

## Account behavior

- The first Play Games sign-in can create a new Arrows player account.
- A returning Play Games profile restores the account mapped to its server-verified player ID.
- Existing email accounts can link Play Games from the in-game account screen. Keep email codes configured for account recovery.
- Play Games Services identity and Google Play Billing purchases are separate integrations.
