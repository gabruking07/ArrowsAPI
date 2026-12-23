# Android release signing guide

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

Snapshot: 2026-12-04. No signing key was generated or inspected outside the repository.

## Identify the correct existing key

Check Play Console's App integrity page to establish whether Play App Signing is enabled and which upload certificate is registered. Locate the matching upload keystore using the owner's approved secret-management process. The Play app-signing key and upload key serve different roles; do not replace or rotate either without following Google's workflow. See [Android app signing](https://developer.android.com/studio/publish/app-signing) and [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756).

No `.jks`, `.keystore`, `.p12` or `.pfx` was found in the repository's inspected files, and no upload-signing variables were configured. This does not prove that the owner has no key stored elsewhere.

## Configure secrets outside Git

Provide these environment variables only to the local release shell or the protected CI secret store:

| Variable | Purpose |
|---|---|
| `ARROWS_UPLOAD_KEYSTORE_PATH` | Path to the existing upload keystore |
| `ARROWS_UPLOAD_KEYSTORE_PASSWORD` | Keystore password |
| `ARROWS_UPLOAD_KEY_ALIAS` | Upload key alias |
| `ARROWS_UPLOAD_KEY_PASSWORD` | Upload key password |

Never paste values into issue trackers, source files, build logs or this documentation. Restrict access to the keystore and keep a separately protected backup according to the owner's key-management policy.

## Build behavior in this repository

`android/app/build.gradle` defines a release signing config only when all four values exist. A pre-build task-graph guard also requires the keystore path to name an existing file. If any condition is missing, `assembleRelease` and `bundleRelease` fail with an explanation before producing an unsigned release artifact.

The guard was exercised without credentials and rejected the bundle request as intended. No signing key or artifact was created. After the owner has verified the key, use `npm.cmd run android:bundle` with JDK 21 as described in [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md).

## Post-build checks

- Confirm the package is `com.arrows.puzzle`, version code exceeds the current Play listing, and the output is a signed AAB.
- Verify the certificate fingerprint matches the upload certificate registered in Play Console.
- Verify the AAB with `bundletool validate` and review the Play Console upload summary.
- Store the artifact and checksums in the release archive without exposing the key.
