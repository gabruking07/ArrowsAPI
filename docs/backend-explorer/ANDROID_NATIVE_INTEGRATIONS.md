> **Updated 2026-12-04:** This original note predates the backend refactor. Its historical source inventory is retained below; use [EXTERNAL_PROVIDER_SETUP](EXTERNAL_PROVIDER_SETUP.md) and [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) for current behavior.

---

## Historical snapshot (pre-refactor)

# Android native integrations

The Android project is a Capacitor shell around the compiled web client. MainActivity registers the local SecureCredential and FrameRate plugins.

```mermaid
flowchart LR
  Main[MainActivity] --> Bridge[Capacitor Bridge]
  Bridge --> Credential[SecureCredentialPlugin]
  Credential --> KeyStore[Android Keystore AES key]
  Credential --> Prefs[Encrypted SharedPreferences payload]
  Bridge --> Frame[FrameRatePlugin]
  Bridge --> Purchases[NativePurchases plugin]
  Bridge --> AdMob[AdMob Capacitor plugin]
  Web[React WebView] --> Bridge
  Web -->|HTTPS fetch| API[Arrows API]
```

SecureCredential accepts constrained key names and bounded values. It encrypts values with AES/GCM/NoPadding using a key held in Android Keystore, storing the packed IV and ciphertext in SharedPreferences. cloud.ts stores the player credential and verified remove-ads marker through this plugin on native platforms. NativePurchases handles purchase UI and tokens; the backend verifies them. AdMob/UMP handles consent and ad presentation locally.

References: android/app/src/main/java/com/arrows/puzzle/MainActivity.java, SecureCredentialPlugin.java, capacitor.config.ts, src/game/cloud.ts, src/game/purchases.ts, and src/game/admob.ts.
