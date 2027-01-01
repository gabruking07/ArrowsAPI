# Arrows Android Permission Audit

Prepared 2027-01-01 by comparing source manifest with the generated release manifest merger report.

| Permission | Source / merged origin | Feature and disposition |
|---|---|---|
| `INTERNET` | App source manifest | Needed for cloud, account, billing verification, Google and ads services. |
| `com.android.vending.BILLING` | App source manifest / billing SDK | Needed for optional Google Play in-app purchases. |
| `VIBRATE` | App source manifest | Haptic feedback. |
| `ACCESS_NETWORK_STATE` | AdMob dependency | SDK connectivity handling. |
| `RECEIVE_BOOT_COMPLETED` | Local notifications dependency | Re-arm scheduled local reminders after reboot. |
| `WAKE_LOCK` | Dependencies | Platform notification/background behavior; confirm against merged dependency manifest when versions change. |
| `POST_NOTIFICATIONS` | Local notifications dependency | User-facing local reminders on Android versions that require runtime permission. Request at feature use, not app startup. |
| `com.google.android.gms.permission.AD_ID` | AdMob/Google dependencies | Ads SDK identifier processing. Declare accurately in Play Console. |
| `ACCESS_ADSERVICES_AD_ID`, `ACCESS_ADSERVICES_ATTRIBUTION`, `ACCESS_ADSERVICES_TOPICS` | Google ads dependencies | Android Privacy Sandbox ad services. Confirm current SDK behavior and Play declarations. |
| `FOREGROUND_SERVICE` | Merged dependency manifest | Originates from a dependency; verify the actual service/component and platform requirement before removing. |
| `SCHEDULE_EXACT_ALARM` | Explicitly removed in source manifest | Exact-alarm access prompt is not needed for inexact game reminders. |
| App-scoped `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | AndroidX/Capacitor merge | Framework-generated protection for non-exported dynamic receivers. |

No location, contacts, camera, microphone or phone permission was present in the inspected merged release manifest. Notification permission must be requested only when reminders are enabled and its Play Console declaration must match actual use.
