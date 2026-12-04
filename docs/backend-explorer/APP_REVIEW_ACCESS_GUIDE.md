# Google Play app review access guide

Google Play review needs a reliable way to reach account-gated features. See Google's [sign-in details requirements](https://support.google.com/googleplay/android-developer/answer/15748846).

## Prepare reviewer access

- [ ] Create or designate a dedicated test account using the released app's real sign-in flow.
- [ ] Ensure the account remains active and has the progress/entitlements needed to review gated screens.
- [ ] Provide accurate, reusable credentials and concise steps in Play Console App access. Store them in Console, not the repository or release docs.
- [ ] Explain any email verification, OTP, region selection or device setup in the reviewer instructions. Ensure review can complete even when external email delivery is delayed.
- [ ] Do not provide a production customer's account or access to real payment credentials.
- [ ] Confirm the account works from a clean install and remains valid throughout review.
- [ ] Revoke or rotate reviewer access when it is no longer needed, without interrupting an active review.

Do not add an unauthenticated production bypass or hard-coded master code for review. If the current OTP flow cannot provide stable reviewer access, make a secure owner-approved test account or review process and verify it on staging before submitting.

## Current state

No Play Console account was available, so no reviewer credentials were created or supplied. The app has email sign-in and account-gated features; the owner must populate the Play Console App access form after verifying a reusable account against the release build.
