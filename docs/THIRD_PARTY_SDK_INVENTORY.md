# Arrows Third-Party SDK and Service Inventory

Prepared 2027-01-01 from package manifests, Android build dependencies and server integration code.

| Provider / component | Integration observed | Data purpose / notes |
|---|---|---|
| Google Mobile Ads / UMP (`@capacitor-community/admob`) | Android client SDK; banner, interstitial, app-open, rewarded and rewarded-interstitial formats; UMP consent and privacy options | Advertising delivery/measurement/protection and regional consent. Production IDs are configured; debug build selects Google's sample test ad IDs. Google may process device/ad identifiers, interactions and diagnostics. |
| Google Play Games Services v2 | Android native plugin and server OAuth verification | Sign-in, account/save recovery. Profile identifier is retained for linkage; server exchanges short-lived auth code with Google. |
| Google Play Billing (`@capgo/native-purchases`) | Android purchase client and server verification | Google processes payment; server validates product and purchase token with Android Publisher API. |
| Capacitor Android / App / Local Notifications | Native application framework, lifecycle and local reminders | Platform integration and local notification scheduling; no remote push-token flow identified in inspected client. |
| Resend | Server API email request | Sends one-time email verification/recovery codes. Code records are described as hashed and expire after 10 minutes. |
| MongoDB/Mongoose | Server database | Account, synchronized game, analytics, reward and purchase records. Analytics event TTL is 90 days; some other economy/purchase/security records lack automatic expiry. |
| Render | Hosting provider named by privacy policy | Runs the game API; confirm account/plan logging and retention settings. |
| React, Capacitor, Vite, Lucide and Tailwind | Client runtime/build/UI | No independent analytics or crash-reporting SDK identified in dependencies inspected. |

No Firebase Analytics or Crashlytics dependency was identified in the client `package.json` or inspected Android app dependencies. Recheck generated dependency reports for the final release artifact.
