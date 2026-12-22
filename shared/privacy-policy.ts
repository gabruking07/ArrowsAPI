export const PRIVACY_POLICY_CONTENT = {
  title: 'Arrows Logic Escape · Privacy & Ad Consent',
  summary: 'This policy describes information handled by Arrows Logic Escape, published by KenoraTech, when you play, sign in, synchronize progress, view ads or buy an in-game item. For privacy questions, contact support@kenoratech.com.',
  sections: [
    {
      title: 'Information stored on your device',
      body: 'The game stores puzzle progress, coins, hints, streaks, player name, settings and notification preferences on your device. Local reminders are scheduled by Android and are not sent by a push-notification server. Clearing app storage or uninstalling the game removes local app data, subject to your device backup settings.',
    },
    {
      title: 'Account and cloud data',
      body: 'If you sign in or use cloud synchronization, the game service handles your email address, generated player identifier, display name, active sign-in sessions, and the progress and settings you synchronize. It also processes gameplay completion, level or puzzle identifiers, reward claims, inventory, achievements, coin balance and purchase status to synchronize your account and verify game rewards.',
    },
    {
      title: 'Play Games sign-in and save recovery',
      body: 'Android versions with Play Games sign-in use your Play Games profile to open your Arrows account. The server verifies that profile with Google and retains a protected profile identifier so it can restore your save. Older versions use email codes. You may receive a one-time code through Resend to verify ownership when linking an older save. Codes are stored as protected hashes and expire after 10 minutes. Do not share a verification code with anyone.',
    },
    {
      title: 'Optional gameplay analytics',
      body: 'Optional gameplay analytics are off unless you enable them in Settings. When enabled, the game sends basic puzzle-completion events and the game mode. You can turn analytics off in Settings; this deletes the analytics events stored for your account. Events expire automatically after 90 days.',
    },
    {
      title: 'Advertising and privacy choices',
      body: 'Players who have not removed ads may receive banner, interstitial, app-open or optional rewarded ads through Google AdMob. Google advertising services may process device identifiers, ad interactions and diagnostics to deliver, measure and protect ads, subject to your regional choices and Google policies. Available ad privacy choices can be managed in the game Settings. See policies.google.com/privacy and support.google.com/admob/answer/6128543.',
    },
    {
      title: 'Purchases',
      body: 'Optional in-app purchases are processed by Google Play Billing. Google handles payment details. The game service receives information needed to validate a purchase, such as the product, order reference and a protected hash of the purchase token. The game developer does not receive or store your payment card number.',
    },
    {
      title: 'Service providers',
      body: 'The game uses Render to operate the game service, Google Cloud Firestore to store game data, Resend to deliver account recovery emails, and Google for Play Games sign-in, advertising and Google Play purchases. We do not sell your email address. Information may be disclosed if required by law or needed to protect the game, players or payment integrity.',
    },
    {
      title: 'Retention and account deletion',
      body: 'You can delete a signed-in account from the Cloud account controls in the game, or request deletion without the app at /delete-account. Deletion removes the linked email identity, active sessions, synchronized progress, inventory, achievements, gameplay and analytics records, migration and synchronization records, and giveaway entries. The service keeps a deleted-account record with the sign-in identity removed and the player-facing ID replaced. The current deletion flow retains some account-linked economy and purchase records, including the coin wallet and ledger, reward claims, redemptions, verified progress, ad-reward sessions, purchase verification records and inactive entitlements. Minimal security and audit records may also remain for balance integrity, purchase/refund reconciliation, abuse prevention, disputes or legal obligations. The retained game economy and purchase records do not currently have an automatic expiry. Contact support to request a review of retained information. Google Play may separately retain purchase records under its own policies.',
    },
    {
      title: 'Security and contact',
      body: 'Connections to the game service use HTTPS, with access controls and safeguards designed to protect account information. No internet service can guarantee absolute security. For privacy questions or requests, contact support@kenoratech.com. Arrows Logic Escape does not ask players to provide a date of birth. A parent or guardian who believes a child has provided an email address for an account can contact support.',
    },
  ],
} as const;
