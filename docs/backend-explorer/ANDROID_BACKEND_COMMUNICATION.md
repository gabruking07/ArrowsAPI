# Android Backend Communication

**Current status:** BLOCKED.

Capacitor Android registers secure credential and frame-rate plugins and uses native purchases/AdMob. Android build could not run because the configured SDK directory is missing.

## Source path

capacitor.config.ts:4; android/app/src/main/java/com/arrows/puzzle/MainActivity.java:1; SecureCredentialPlugin.java:21

## Current execution path

~~~mermaid
flowchart LR
React[App.tsx] --> Capacitor[Capacitor]
Capacitor --> Secure[SecureCredential plugin]
Capacitor --> Purchases[Native Purchases]
Capacitor --> Ads[AdMob]
Plugins --> API[Arrows backend]
~~~

For consolidated implementation status and known gaps, see [ANDROID INTEGRATION REPORT](./ANDROID_INTEGRATION_REPORT.md).
