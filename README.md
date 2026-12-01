# Arrows Logic Escape

A mobile friendly directional escape puzzle built with React, Vite, and Capacitor.

## Run the game

Requirements: Node.js 20 or newer.

```sh
npm install
npm run dev
```

## Build an Android APK for phone testing

Install Android Studio with Android SDK Platform 35 or newer and JDK 21, then run:

```sh
npm run android:sync
```

Open the generated `android` folder in Android Studio, or build a debug APK from the project root:

```powershell
cd android
\.\gradlew.bat assembleDebug
```

The installable APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the phone and open it to install. A debug APK is for testing; Google Play releases need a signed Android App Bundle and a Play Console listing.

## Android app identity

- Display name: Arrows Logic Escape
- Application ID: `com.arrows.puzzle`
- Web build: `dist`

Set `VITE_ADMOB_TESTING=true` in the local environment while testing ads. Configure the app's production AdMob and Play Billing products before a store release.

## Cloud API and player synchronization

An independent Node.js/Express/TypeScript/Mongoose API lives in [`server/`](server/). It uses its own Atlas database, player sessions and service credentials. The Android game never connects directly to MongoDB. Set `VITE_ARROWS_API_URL` to the deployed HTTPS API origin when building a cloud-enabled app; leaving it empty preserves offline-only operation.

The API requires Atlas transaction support for wallet changes. Configure its private variables, seed the Arrows catalog and deploy it using the instructions in [MongoDB Atlas and API setup](docs/mongodb-atlas-and-deployment.md). The local data policy and one-time migration are in [Database migration](docs/database-migration.md); Android sync behavior is in [Android synchronization](docs/android-synchronization.md).

## KenoraTech Admin API

The Arrows API exposes scoped, signed admin routes for real players, progress, wallets, purchases, inventory and migration state. This repository does not include the separate centralized Admin portal source, so the portal UI at `admin.kenoratech.com/arrows/players` still needs its own repository to consume those routes. See the [Admin integration contract](docs/admin-integration.md) for route scopes and request signing. No player fixtures or simulated production sync are created by the catalog seed.

## API checks

```sh
cd server
npm test
```

The unit tests run without a database. The player API integration test is skipped unless `ARROWS_TEST_MONGODB_URI` points to a dedicated replica-set test deployment. Google Play end-to-end receipt verification also needs the real Play service-account credentials and a real purchase token.
