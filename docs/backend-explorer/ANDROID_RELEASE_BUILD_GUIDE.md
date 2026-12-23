# Android release build guide

Use the signed **1.1 (version code 4)** bundle for Play Games sign-in and the purchase pause if it is available in Play Console. The local artifact is `android/app/build/outputs/bundle/release/Arrows-Logic-Escape-1.1-vc4-Play-Games.aab`. Upload it to Internal testing if it is absent from the track. The Render Free health-check schedule and Firestore cutover use the same API URL and require no rebuild. [Arrows deployment on Render Free](../render-free-deployment.md)

## Environment requirements

- JDK 21. The app and Capacitor modules compile Java source release 21.
- Android SDK platform 36, build tools and licenses. A project-local SDK cache exists at `android/.gradle-user-home/local-android-sdk`; ignored `android/local.properties` points there.
- Gradle wrapper 8.14.3 and Android Gradle Plugin 8.13.0 are present/cached.
- A connected Android device or emulator for local checks, and a Play-installed build for Play Games sign-in testing.

The project script uses the project Gradle cache when `GRADLE_USER_HOME` is not set. Set the real JDK path in the shell that launches the build; do not commit SDK/JDK paths.

## Debug APK

From the repository root in PowerShell, point `JAVA_HOME` to an installed JDK 21 directory, then run:

```powershell
$env:JAVA_HOME = '<JDK 21 home>'
npm.cmd run android:debug
```

The command builds the web app with Google sample test ad units, runs `cap sync android`, then runs `assembleDebug`. Expected output: `android/app/build/outputs/apk/debug/app-debug.apk`.

Install only a freshly built APK after checking its timestamp and package ID:

```powershell
& 'android/.gradle-user-home/local-android-sdk/platform-tools/adb.exe' install -r 'android/app/build/outputs/apk/debug/app-debug.apk'
```

## Release APK or Play AAB

Release modes force `VITE_ADMOB_TESTING=false` before Vite builds, so they do not inherit the local test-ads toggle. Production AdMob IDs and app ID must still be verified by the owner.

Set these secrets in the shell or CI secret manager without writing them to source files:

```text
ARROWS_UPLOAD_KEYSTORE_PATH
ARROWS_UPLOAD_KEYSTORE_PASSWORD
ARROWS_UPLOAD_KEY_ALIAS
ARROWS_UPLOAD_KEY_PASSWORD
```

Use the existing upload key associated with the Play Console app. For a fresh Play Games AAB, set `VITE_ARROWS_API_URL=https://arrows-api.onrender.com`, provide the Firebase `android/app/google-services.json` for `com.arrowslogicescape.game`, then run:

```powershell
$env:JAVA_HOME = '<JDK 21 home>'
$env:ARROWS_PLAY_GAMES_APPLICATION_ID = '249704517758'
$env:ARROWS_PLAY_GAMES_SERVER_CLIENT_ID = '<game server web OAuth client ID>'
$env:ARROWS_ANDROID_VERSION_CODE = '<unused version code higher than current Play uploads>'
npm.cmd run android:bundle
```

For a release APK instead, use `npm.cmd run android:release`. The Gradle guard rejects release tasks if a signing variable is absent or the keystore path is not an existing file; no unsigned release artifact is generated. Keep the keystore and all passwords outside the repository.

## Before distribution

1. Confirm `ARROWS_ANDROID_VERSION_CODE` is higher than the versions already uploaded before building a new release.
2. Build a fresh artifact and verify timestamp, signature, package ID, version, target API 36 and production AdMob IDs.
3. Run `bundletool validate`, inspect the AAB contents and confirm 16 KB page-size support.
4. Install the debug build on representative API levels and test first launch, sign-in, logout, game progress, wallet, purchases/restores, ads/consent, account deletion, rotation, background/foreground and offline behavior.
5. Complete Play Console forms and staged testing per [GOOGLE_PLAY_RELEASE_CHECKLIST](./GOOGLE_PLAY_RELEASE_CHECKLIST.md).

The signed version code 4 bundle passed local package, version and upload certificate validation. Confirm the track state in Play Console and complete device testing before production promotion.
