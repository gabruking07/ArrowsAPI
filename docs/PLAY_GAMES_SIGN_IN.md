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

## Account behavior

- The first Play Games sign-in can create a new Arrows player account.
- A returning Play Games profile restores the account mapped to its server-verified player ID.
- Existing email accounts can link Play Games from the in-game account screen. Keep email codes configured for account recovery.
- Play Games Services identity and Google Play Billing purchases are separate integrations.
