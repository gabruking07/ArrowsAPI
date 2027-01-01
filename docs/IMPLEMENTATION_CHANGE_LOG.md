# Privacy, Security and AdMob Implementation Change Log

Date: 2027-01-01

- Completed a code-based baseline audit and recorded the findings in `PRIVACY_SECURITY_ADMOB_AUDIT.md` before source changes.
- Changed `client/src/game/admob.ts`: UMP consent lookup or form errors now stop AdMob initialization. The local game remains usable, and future initialization attempts can retry UMP.
- Added `PRIVACY_DATA_INVENTORY.md`, `THIRD_PARTY_SDK_INVENTORY.md`, `ADMOB_COMPLIANCE_AUDIT.md`, `ANDROID_PERMISSION_AUDIT.md` and `SECURITY_AUDIT.md`.
- `npm run lint`: passed.
- `npm run test:unit`: passed, 32 tests.
- After explicit user approval, `npm run build` regenerated `client/public/legal/native-purchases-source.tar` and completed successfully. Vite reported one existing large JavaScript chunk (626 kB minified); output otherwise completed.
- Updated the Play Games native failure message to include Google's status code and distinguish an unauthenticated/cancelled result. The Profile progress status now says whether it is linking Play Games, creating an account or restoring progress.
- Android Java compilation could not complete: Android SDK Build-Tools 35 and Platform 36 licenses are not accepted, and the configured `sdk.dir` path is missing. No device is attached for an end-to-end sign-in test.
- The local `secret/server/arrows.env` has no Play Games web client ID or secret. A request to the configured API auth-status endpoint timed out, so deployed server configuration could not be verified.
- The build shell did not have release signing variables or Play Games project/web client variables. A prior `app-release.aab` exists from 2026-12-31, but it predates this source change and was not replaced. No newly signed release AAB was produced or uploaded; Play Console publication remains manual after signing/configuration and device verification.
- The project signing script successfully loaded the local upload key without printing it and completed web build/Capacitor sync, but release bundling stopped because Android SDK Build-Tools 35.0.0 and Android Platform 36 licenses are not accepted. The configured SDK path in `local.properties` does not exist. The existing AAB's merged manifest reports version code 56; the next build should use 57.
- Profile auth status now includes server-side Play Games configuration; linking/sign-in is disabled only when the API explicitly reports that OAuth is not configured. Link progress explains that the current save syncs before Play Games linking.
- Re-ran lint and all 32 unit tests successfully. Production client build passed. The updated signed AAB build was attempted with version code 57 and again stopped at the unaccepted SDK licenses; no replacement AAB was created.
