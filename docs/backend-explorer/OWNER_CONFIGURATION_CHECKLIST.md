# Owner configuration checklist

The [Render Free deployment guide](../render-free-deployment.md) describes the active rollout. Use this checklist for work that needs account access or a test device.

## Android build and signing

- [ ] Install/select JDK 21 and build `npm.cmd run android:debug`.
- [ ] Connect a representative Android device or emulator; install the fresh APK and complete the app smoke-test list.
- [ ] In Play Console, verify app ID `com.arrowslogicescape.game`, App integrity, Play App Signing and the registered upload certificate.
- [ ] Locate the existing upload keystore. Configure the four variables in [RELEASE_SIGNING_GUIDE](./RELEASE_SIGNING_GUIDE.md) through a protected local shell/CI secret store.
- [ ] Check the Internal testing track for signed 1.1 (version code 4). Set `ARROWS_ANDROID_VERSION_CODE` only when building a newer AAB.
- [ ] Resolve min API 24 vs. current Capacitor API 26+ support statement; decide the lowest supported device API and validate dependencies.
- [ ] Build a signed AAB and confirm signature, version, target API 36 and 16 KB support.

## Backend and provider verification

- [ ] Check Render workspace capacity and deploy the [free Cloudflare health-check Worker](../../ops/render-health-check/README.md).
- [ ] Verify the Firestore build in emulators and prepare the production records before marking the namespace ready. [Firestore cutover guide](../firestore-migration.md)
- [ ] Confirm Play Games status, billing pause, save recovery and purchase restoration after the Firestore deployment.
- [ ] Configure staging Resend, Play Developer API service account, RTDN/Pub/Sub and AdMob SSV values; verify email, purchase/restore, acknowledgements, refunds/voided purchases and rewarded-ad reconciliation.
- [ ] Confirm retry jobs and multi-instance locking/recovery on staging.
- [ ] Deploy and verify the KenoraTech Admin progress restoration and coin adjustment controls. [Admin integration](../admin-integration.md)

## Privacy and Play Console declarations

- [ ] Host the privacy policy and set `VITE_PRIVACY_POLICY_URL` in the protected frontend configuration.
- [ ] Host the external account deletion page and submit its URL in Play Console; test that it reaches the same deletion workflow as the in-app action.
- [ ] Complete Data safety from actual backend and SDK behavior, including AdMob and Play Billing; review advertising ID declarations and merged permissions.
- [ ] Configure app access instructions with a reusable reviewer account and reliable sign-in steps.
- [ ] Complete ads, target audience, content rating, countries/regions, app category and financial-feature declarations.
- [ ] Verify giveaway rules, entry method and virtual-only prize behavior against the released implementation and applicable local law.
- [ ] Confirm the developer account type/creation date and whether the conditional 12-tester/14-day closed testing requirement applies.

## Release approval

- [ ] Review [GOOGLE_PLAY_RELEASE_CHECKLIST](./GOOGLE_PLAY_RELEASE_CHECKLIST.md), final AAB report and Play Console pre-launch results.
- [ ] Run the traceability matrix row-by-row audit before treating its 650 requirements as measured completion status.
- [ ] Obtain owner approval before any production migration, live release or external portal change. None was performed in this audit.
