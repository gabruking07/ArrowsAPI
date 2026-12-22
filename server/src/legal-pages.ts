const pageStyles = `
  :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; background: #f4f6fb; color: #111827; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 16px; }
  main { max-width: 820px; margin: 0 auto; padding: 32px clamp(20px, 5vw, 48px); border: 1px solid #e5e7eb; border-radius: 20px; background: #fff; box-shadow: 0 12px 36px rgba(15, 23, 42, .08); }
  h1 { margin: 0 0 8px; color: #10132b; font-size: clamp(1.8rem, 5vw, 2.4rem); }
  h2 { margin: 28px 0 8px; color: #10132b; font-size: 1.12rem; }
  p, li { line-height: 1.65; }
  a { color: #4f46e5; }
  .meta, footer { color: #64748b; font-size: .9rem; }
  .card { margin: 20px 0; padding: 16px 18px; border-radius: 14px; background: #f5f3ff; }
  .action { display: inline-block; margin: 8px 0; padding: 12px 18px; border-radius: 999px; background: #5b35e8; color: white; font-weight: 700; text-decoration: none; }
  footer { margin-top: 32px; padding-top: 18px; border-top: 1px solid #e5e7eb; }
  @media (max-width: 520px) { body { padding: 12px 8px; } main { padding: 24px 18px; border-radius: 14px; } }
`;

function renderPage(title: string, summary: string, content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${summary}">
  <title>${title}</title>
  <style>${pageStyles}</style>
</head>
<body><main>${content}</main></body>
</html>`;
}

export const privacyPolicyHtml = renderPage(
  'Privacy Policy | Arrows Logic Escape',
  'Privacy Policy for Arrows Logic Escape, including information handling, advertising, account deletion and contact details.',
  `<header>
    <h1>Privacy Policy</h1>
    <p><strong>Arrows Logic Escape</strong>, published by KenoraTech</p>
    <p class="meta">Last updated: December 5, 2026</p>
  </header>
  <p>This policy explains how Arrows Logic Escape handles information when you play the game, use email sign-in, synchronize progress, view ads or make an in-app purchase.</p>

  <h2>Information stored on your device</h2>
  <p>The game stores gameplay progress, settings, notification preferences and scheduled local reminders on your device. Local reminders are scheduled by Android; the game does not send them through a push-notification server. Local information can be removed by clearing the app's storage or uninstalling the app, subject to your device's backup settings.</p>

  <h2>Information used for account and cloud features</h2>
  <p>If you use email sign-in or cloud synchronization, the game processes your email address, a generated player identifier, account display name, sign-in sessions and the progress and settings you choose to synchronize. The game service also processes information needed to synchronize progress and verify gameplay rewards, such as completion mode, level or puzzle identifiers, reward claims, inventory and account coin balance.</p>
  <p>Email verification messages are delivered by Resend. Verification codes are stored as protected hashes and expire after 10 minutes. Do not share a sign-in code with anyone.</p>

  <h2>Optional gameplay analytics</h2>
  <p>Optional gameplay analytics are off unless you enable them in Settings. When enabled, the game sends basic puzzle-completion events and the game mode associated with each event. You can turn analytics off in Settings; doing so also deletes the gameplay analytics events stored for your account. Analytics events are automatically deleted after 90 days.</p>

  <h2>Advertising and consent</h2>
  <p>Players who have not removed ads may receive banner, interstitial, app-open or optional rewarded ads through Google AdMob. Google and its advertising services may process device identifiers, ad interactions and diagnostics to deliver, measure and protect advertising, subject to your regional choices and Google's policies. You can manage available ad privacy choices from the game's Settings. See <a href="https://policies.google.com/privacy">Google's Privacy Policy</a> and <a href="https://support.google.com/admob/answer/6128543">Google's information about advertising and privacy</a>.</p>

  <h2>Purchases</h2>
  <p>Optional purchases are processed by Google Play Billing. Google handles payment details. The game service receives purchase verification information such as the product, order reference and a protected hash of the purchase token so it can validate purchases, grant the correct game item and handle refunds or purchase disputes. The game developer does not receive or store your payment card number.</p>

  <h2>Service providers and disclosure</h2>
  <p>Information is processed by service providers that operate the game, including Render for the game service, Google Cloud Firestore for game data, Resend for account recovery email delivery, and Google for Play Games sign-in, advertising and Google Play purchases. We do not sell your email address. Information may also be disclosed when required by law or when necessary to protect the service, players or payment integrity.</p>

  <h2>Retention and account deletion</h2>
  <p>Local game information remains on your device until you remove it. Account information is kept while the account is active. You can delete a signed-in account from the account controls in the game. Deletion removes the linked email identity, active sessions, synchronized game progress, game inventory, coin balance and gameplay ledger, reward claims, gameplay records, analytics and other account gameplay data. The service keeps a minimal deleted-account marker so the old credentials cannot be used.</p>
  <p>Some purchase-verification, refund, security and audit records may be retained without the email sign-in identity when needed for payment reconciliation, fraud prevention, disputes or legal obligations. These records are kept only for those purposes and as long as needed. Google Play may separately retain purchase records under its own policies.</p>
  <p>If you no longer have the app, <a href="/delete-account">visit the account-deletion page</a> to request deletion. The page explains how to contact support without reinstalling the game.</p>

  <h2>Security and your choices</h2>
  <p>Game-service connections use HTTPS. We use access controls and safeguards designed to protect account information, but no internet service can guarantee absolute security. You can use the game without cloud sign-in, turn off optional analytics, manage available ad-consent choices, and request account deletion.</p>

  <h2>Children</h2>
  <p>Arrows Logic Escape is a general puzzle game. The game does not ask players to provide a child's personal information. If you believe a child has provided personal information through an account, contact support so we can review the request.</p>

  <h2>Changes and contact</h2>
  <p>We may update this policy as the game changes. The current version will remain available at this address and its update date will be shown above. For privacy questions or requests, email <a href="mailto:support@kenoratech.com">support@kenoratech.com</a>.</p>
  <footer><a href="https://kenoratech.com">KenoraTech</a> · <a href="/delete-account">Request account deletion</a></footer>`
);

const deletionMailto = 'mailto:support@kenoratech.com?subject=Arrows%20Logic%20Escape%20account%20deletion&body=I%20request%20deletion%20of%20my%20Arrows%20Logic%20Escape%20account.%0A%0AEmail%20address%20used%20to%20sign%20in%3A%20%0APlayer%20ID%20(if%20known)%3A%20%0A%0AI%20understand%20that%20support%20may%20contact%20me%20to%20verify%20ownership.%20I%20will%20not%20include%20my%20password%20or%20verification%20code.';

export const accountDeletionHtml = renderPage(
  'Delete Your Account | Arrows Logic Escape',
  'How to request deletion of your Arrows Logic Escape account and associated game data.',
  `<header>
    <h1>Delete your account</h1>
    <p><strong>Arrows Logic Escape</strong>, published by KenoraTech</p>
  </header>
  <p>You can delete your account in the game from <strong>Settings → Account → Delete account</strong>. This removes the account's linked email sign-in and associated cloud gameplay data.</p>
  <section class="card">
    <h2>Do not have the game installed?</h2>
    <p>Send a deletion request from the email address linked to your account. Include your player ID if you know it. Support may reply to confirm that you own the account.</p>
    <p><strong>Never send your password or email verification code.</strong></p>
    <a class="action" href="${deletionMailto}">Email an account-deletion request</a>
    <p class="meta">If the button does not open an email app, write to <a href="mailto:support@kenoratech.com">support@kenoratech.com</a> with the subject “Arrows Logic Escape account deletion.”</p>
  </section>
  <h2>What deletion removes</h2>
  <p>We remove the linked email identity, active sign-in sessions, synchronized progress, coin balance and gameplay ledger, inventory, reward claims, gameplay records, analytics, and other account gameplay data. The game cannot restore this data after deletion.</p>
  <h2>Limited records that may remain</h2>
  <p>A minimal deleted-account marker is retained to prevent old credentials from being reused. Purchase-verification, refund, security and audit records may remain without the email sign-in identity when needed for payment reconciliation, fraud prevention, disputes or legal obligations. These are retained only for those purposes and as long as needed. Google Play independently handles payment records under its own policies.</p>
  <p>Read the <a href="/privacy">Arrows Logic Escape Privacy Policy</a> or contact <a href="mailto:support@kenoratech.com">support@kenoratech.com</a> with questions.</p>
  <footer>KenoraTech · <a href="https://kenoratech.com">Official website</a></footer>`
);
