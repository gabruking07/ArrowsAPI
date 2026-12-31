# Android release build guide

Build the Android app from the `arrows` project directory. The app uses the Arrows API URL configured through `VITE_ARROWS_API_URL`; it does not need a Google services configuration file.

```powershell
npm run android:bundle
```

Release bundle generation requires the upload keystore settings documented in the Android build configuration. Keep signing secrets outside the repository.
