# Arrows AdMob Compliance Audit

Prepared 2027-01-01 from the app ad service, call sites, package dependency, app manifest and build mode script.

## Verified in code

- Android app ID is set in the source manifest. Production banner, interstitial, rewarded, rewarded-interstitial and app-open IDs are configured.
- Android debug mode selects Google's sample test ad unit IDs and initializes AdMob with test mode. Release and bundle modes select production IDs. Do not run production ads during development.
- Banner is bottom anchored and its measured height is propagated to the app layout. Ads are hidden while a remove-ads entitlement is being restored and after it is verified.
- Interstitial cadence is every third campaign advance; app-open ads have a 60-second cooldown. Rewarded ads are initiated through explicit game actions and are optional.
- UMP consent info and required consent form are checked before SDK initialization. Settings exposes privacy options when UMP says they are required.
- Server-side verification is present for configured rewarded ads. Client-reported local counters are not the authority for protected rewards.

## Issue fixed in this audit

Previously, an exception from UMP consent info/form handling was caught and AdMob initialized anyway. The app now returns without initializing ads when UMP fails. Offline/local gameplay remains available, and a subsequent initialization attempt can retry UMP.

## Manual AdMob checks before release

- Confirm app ID, every production unit and the application package in AdMob; ensure units are approved/active and belong to the publisher.
- Publish UMP messages for all required regions, including privacy-options availability and the desired ad purposes/vendors. Code alone cannot configure or prove the dashboard state.
- Add test devices and use debug/test units for all development verification. Never click live ads during testing.
- Review live placements on supported phones/tablets for accidental taps, content overlap, unsuitable interstitial timing, and ad display during loading/error states.
- Verify live fill/failure paths, remove-ads entitlement restore and consent withdrawal on a physical device. Ads failing to load must not block gameplay.
- Confirm server-configured rewarded unit IDs (if used) match the intended production units and SSV key setup.
