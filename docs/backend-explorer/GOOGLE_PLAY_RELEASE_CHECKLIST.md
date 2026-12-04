# Google Play release checklist

Snapshot: 2026-12-04. This checklist is a preparation record; no Play Console account was accessed and no declaration was submitted.

## Package and Android policy

- [x] Confirm package ID from source and merged manifest: `com.arrows.puzzle`.
- [x] Confirm current compiled target API: 36. From 2026-08-31, Google Play requires new apps and updates to target API 36. See [Target API level requirements](https://support.google.com/googleplay/android-developer/answer/11926878).
- [ ] Check the existing Play Console listing and choose a `versionCode` greater than every previously uploaded version. Source currently says versionCode 1 and versionName 1.0.
- [ ] Resolve minSdk 24 against the current [Capacitor Android support documentation](https://capacitorjs.com/docs/android), which states API 26+; decide the supported device range and test it.
- [ ] Build and inspect the signed AAB. Static cached dependency ELF segments are aligned to 16,384 bytes, but final bundle packaging has not been checked. See [Android 16 KB page-size guidance](https://developer.android.com/guide/practices/page-sizes).
- [ ] Check release manifest, exported components, permissions, native libraries and bundle contents after the signed build.

## Store listing and policy declarations

- [ ] Complete app name, short/full descriptions, icon, feature graphic, screenshots, category, support contact and current store listing URLs.
- [ ] Complete content rating questionnaire and target-audience declaration using the real release audience and gameplay.
- [ ] Declare ads accurately. The Android merged manifest contains `com.google.android.gms.permission.AD_ID` and AdServices permissions; AdMob is included.
- [ ] Complete Data safety with actual app, backend, AdMob and Play Billing SDK behavior. Do not copy assumed values from this checklist. Google's [Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469) includes third-party SDK collection and sharing.
- [ ] Host a public privacy policy and enter its URL. The current local `VITE_PRIVACY_POLICY_URL` is empty.
- [ ] Provide an external account-deletion webpage in addition to the in-app deletion flow. See [Google Play account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111).
- [ ] Complete app access instructions and supply a reusable reviewer account. See [App review sign-in requirements](https://support.google.com/googleplay/android-developer/answer/15748846).
- [ ] Confirm financial-features, news, health, government, and other category-specific declarations apply or do not apply based on the released product.

## Billing, ads, giveaways and testing

- [x] Native purchase dependency resolves Google Play Billing Library 9.1.0. Google's current [Billing deprecation schedule](https://developer.android.com/google/play/billing/deprecation-faq) supports version 9 through 2028-08-31; still verify the exact shipped dependency after release build.
- [ ] Verify Play product IDs, prices, countries, tax, purchase acknowledgement, restore, refunds and RTDN using test products. The source contains products but no live purchase was performed.
- [ ] Verify AdMob app/ad-unit IDs, consent behavior, privacy options, test-device setup and SSV callback on a test device. Release build mode selects production ad units.
- [ ] Confirm giveaways remain free to enter and their prizes are only in-game coins/cosmetics; review the final rules and countries against the [Developer Program Policy](https://support.google.com/googleplay/android-developer/answer/18265346). Source prize types inspected here do not establish jurisdiction-specific compliance.
- [ ] If the developer account is a personal account created after 2023-11-13, confirm the required closed test of at least 12 opted-in testers for 14 continuous days before applying for production access. See [testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465). Account type and creation date are unknown.
- [ ] Decide internal/closed/production track and document tester feedback. No Play Console testing track was created.

## Signing and upload

- [ ] Confirm Play App Signing status and identify the existing upload key before producing an upload. See [Android app signing](https://developer.android.com/studio/publish/app-signing) and [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756).
- [ ] Configure signing credentials through a secure local/CI secret store; do not add keystore/passwords to Git or these docs.
- [ ] Build the signed AAB using [ANDROID_RELEASE_BUILD_GUIDE](./ANDROID_RELEASE_BUILD_GUIDE.md).
- [ ] Validate bundle signature, package ID, version, target SDK, permissions, native ABIs, 16 KB page support and Play Console pre-launch report.
- [ ] Upload only after owner review of the generated bundle and completed Console declarations.

## Current state

Local target API, package ID, permission merge and billing dependency have been inspected. JDK 21, upload signing, DB/provider/device verification, privacy/deletion URLs and Play Console access are still required. No bundle or Console submission exists. See [FINAL_RELEASE_REPORT](./FINAL_RELEASE_REPORT.md).
