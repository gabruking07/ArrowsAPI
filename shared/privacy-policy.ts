export const PRIVACY_POLICY_CONTENT = {
  title: 'Arrows Logic Escape · Privacy & Ad Consent',
  summary: 'Arrows Logic Escape keeps your puzzle progress on your device unless you choose cloud sync or sign in.',
  sections: [
    {
      title: '1. Game Progress & Settings',
      body: 'Levels, stars, coins, hints, streaks, player name, and preferences are stored locally. If you sign in or enable cloud sync, Arrows stores your synced game progress and settings with your player account.',
    },
    {
      title: '2. Email sign-in',
      body: 'Email OTP codes are sent through Resend. Arrows stores your email address and account sign-in identifiers to sign you in and sync progress. Deleting your cloud player account deletes its linked identity data.',
    },
    {
      title: '3. Advertising & Consent (Google AdMob)',
      body: 'Free users may see banner, interstitial, app-open, or optional rewarded ads served by Google AdMob. AdMob may collect device advertising identifiers and diagnostics subject to Google privacy policies and your regional consent choice.',
    },
    {
      title: '4. In-App Purchases (Google Play)',
      body: 'Optional one-time purchases (Remove Ads and Arrow Coins packs) are processed securely by Google Play Billing. We do not collect or store your payment card or billing details.',
    },
  ],
} as const;
