# Player authentication

## Play Games sign-in

Arrows Android builds with Play Games enabled use a verified Play Games profile to open the player's account. Sign in on another device with the same profile to restore the server save. An unlinked profile can recover a previous account or explicitly create a new one.

The Android build uses `ARROWS_PLAY_GAMES_APPLICATION_ID=249704517758` and the game server's public web OAuth client ID in `ARROWS_PLAY_GAMES_SERVER_CLIENT_ID`. The API uses `PLAY_GAMES_APPLICATION_ID`, `PLAY_GAMES_SERVER_CLIENT_ID`, `PLAY_GAMES_SERVER_CLIENT_SECRET` and `FIREBASE_ANDROID_APP_ID`. Store the OAuth client secret in the server environment.

For the Firestore release, set `ARROWS_PLAY_GAMES_SIGN_IN=true` and `ARROWS_EMAIL_SIGN_IN_ENABLED=false`. Check that `/api/v1/player/auth/play-games/status` reports both `enabled` and `gameplaySignIn` as true. Version 4 contains the Play Games UI and is ready for Internal testing on the existing API URL.

## Recover an old save

A player first verifies Play Games, then confirms ownership of the email address linked to the old save with a six-digit code. The API stores a keyed hash of the code. `RESEND_API_KEY` and `EMAIL_OTP_FROM` control email delivery. The code expires after 10 minutes, has a one-minute resend cooldown, and allows at most five attempts.

Recovery needs the original identity and player data. The Firestore release does not copy legacy data automatically. See the [Firestore cutover guide](firestore-migration.md) for data preparation and [manual recovery](firestore-migration.md#manual-player-recovery) for admin adjustments.

Signing out clears the active device session and account-specific cache. A reviewable legacy device backup can remain for inspection. Returning players with an existing linked session can play locally while Render wakes. First sign-in and recovery require the API. [Render Free deployment](render-free-deployment.md)
