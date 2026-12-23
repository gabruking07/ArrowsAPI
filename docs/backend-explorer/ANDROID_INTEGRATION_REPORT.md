# Android integration report

> Historical audit snapshot. For the current Arrows setup, see [Render Free deployment](../render-free-deployment.md) and [Firestore cutover](../firestore-migration.md).

- Capacitor app id and Android applicationId remain com.arrows.puzzle (capacitor.config.ts:4; android/app/build.gradle:4-8).
- MainActivity registers SecureCredential and FrameRate native plugins. SecureCredential stores AES-GCM ciphertext in SharedPreferences with a 256-bit AndroidKeyStore key.
- Native purchases use @capgo/native-purchases; AdMob uses @capacitor-community/admob. Transactions are backend-verified before UI marks purchase complete.
- ANDROID_HOME points to a path that does not exist. No Android build or current APK was produced in this audit.
- AdMob application id is a public client identifier in native manifest/config, not a private credential.
- Vite production web build succeeded; this does not validate Gradle, signing, Play Billing, plugin runtime, or APK install.

~~~mermaid
flowchart TD
React[React App.tsx] --> Capacitor[Capacitor runtime]
Capacitor --> Secure[SecureCredential Android plugin]
Secure --> KeyStore[Android Keystore AES-GCM key]
Capacitor --> Purchase[Native Purchases plugin]
Purchase --> Cloud[cloud.ts purchase verification]
Cloud --> API[Backend billing verify]
Capacitor --> Ads[AdMob plugin]
Ads --> SSV[Backend signed callback]
~~~
