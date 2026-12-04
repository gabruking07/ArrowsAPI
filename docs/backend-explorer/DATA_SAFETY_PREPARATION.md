# Google Play Data safety preparation

This document prepares evidence collection; it is not a completed Data safety declaration. The final answers must reflect the shipped version, backend configuration and each included SDK. Google's [Data safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469) requires developers to account for third-party SDK behavior.

## Source areas to reconcile

| Area | Source evidence to review | Owner verification still needed |
|---|---|---|
| Email account and sessions | `server/src/modules/players/`, account/session models, sign-in screens | Exact fields retained, purposes, deletion timing, email provider retention and sharing. |
| Game progress and economy | Player progress, wallet, transaction and offline sync modules | Exact stored identifiers, balances, history, retention, export/deletion handling. |
| Purchases | `@capgo/native-purchases`, server billing verification and refund modules | Play purchase token lifecycle, server logs, retention and sharing. |
| Advertising | `@capacitor-community/admob`, merged Android manifest and `AD_ID` permission | AdMob collection/sharing, consent regions, personalized advertising, retention and opt-out behavior. |
| Analytics/diagnostics | Consent-controlled analytics API and runtime logs | Every event/property, recipient, retention and consent state in production. |
| Email delivery | Resend integration configuration | Data sent to provider, region, retention and processor terms. |

This table is a collection guide, not a declaration of which fields are “collected,” “shared,” “optional,” or retained for a specific period. Confirm those answers against real production configuration and SDK disclosures before submission.

## Required evidence before entering Console answers

- Inspect the production server environment and database schema without exposing secret values.
- Inspect each shipped SDK's current data disclosure and merged permissions.
- Record each data type, collection trigger, purpose, recipient, processing region, retention period, encryption/transport and deletion path.
- Confirm analytics consent is honored end-to-end and that account deletion removes or de-identifies every eligible record.
- Reconcile privacy policy, in-app disclosures, account deletion page and Play Data safety answers.
- Save the review date and app version with the completed owner-approved answers.

## Current release evidence

- `VITE_PRIVACY_POLICY_URL` is empty in the current local configuration.
- The merged Android manifest contains `com.google.android.gms.permission.AD_ID` and AdServices access permissions.
- An in-app account deletion action exists, but an external deletion web page URL has not been configured.
- No Play Console Data safety answers were entered or checked.

Related requirements: [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111), [advertising ID](https://support.google.com/googleplay/android-developer/answer/6048248), and [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469).
