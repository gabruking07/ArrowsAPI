const styles = `
  :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; background: #f4f6fb; color: #111827; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 28px 16px; }
  main { max-width: 760px; margin: 0 auto; padding: 32px clamp(20px, 5vw, 48px); border: 1px solid #e5e7eb; border-radius: 20px; background: #fff; box-shadow: 0 12px 36px rgba(15, 23, 42, .08); }
  h1 { margin: 0 0 8px; color: #10132b; font-size: clamp(1.8rem, 5vw, 2.4rem); }
  h2 { margin: 24px 0 8px; color: #10132b; font-size: 1.1rem; }
  p { line-height: 1.65; }
  a { color: #4f46e5; }
  .meta, footer { color: #64748b; font-size: .9rem; }
  .card { margin: 20px 0; padding: 16px 18px; border-radius: 14px; background: #f5f3ff; }
  .action { display: inline-block; margin: 8px 0; padding: 12px 18px; border-radius: 999px; background: #5b35e8; color: white; font-weight: 700; text-decoration: none; }
  footer { margin-top: 32px; padding-top: 18px; border-top: 1px solid #e5e7eb; }
  @media (max-width: 520px) { body { padding: 12px 8px; } main { padding: 24px 18px; border-radius: 14px; } }
`;

export const accountDeletionHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="How to request deletion of your Arrows Logic Escape account and associated game data.">
  <meta name="theme-color" content="#f4f6fb">
  <title>Delete Your Account | Arrows Logic Escape</title>
  <style>${styles}</style>
</head>
<body><main>
  <header>
    <h1>Delete your account</h1>
    <p><strong>Arrows Logic Escape</strong>, published by KenoraTech</p>
  </header>
  <p>In the game, open the <strong>Cloud account</strong> controls and choose <strong>Delete cloud account</strong>. You can also request account deletion here if you no longer have the game installed.</p>
  <section class="card">
    <h2>Request deletion without the game</h2>
    <p>Send a request from the email address linked to your account. Include your player ID if you know it. Support may reply to confirm account ownership.</p>
    <p><strong>Never send your password or email verification code.</strong></p>
    <a class="action" href="mailto:support@kenoratech.com?subject=Arrows%20Logic%20Escape%20account%20deletion&body=I%20request%20deletion%20of%20my%20Arrows%20Logic%20Escape%20account.%0A%0AEmail%20address%20used%20to%20sign%20in%3A%20%0APlayer%20ID%20(if%20known)%3A%20%0A%0AI%20understand%20that%20support%20may%20contact%20me%20to%20verify%20ownership.%20I%20will%20not%20include%20my%20password%20or%20verification%20code.">Email an account-deletion request</a>
    <p class="meta">If the button does not open an email app, write to <a href="mailto:support@kenoratech.com">support@kenoratech.com</a> with the subject "Arrows Logic Escape account deletion."</p>
  </section>
  <h2>Information removed</h2>
  <p>Deletion removes the linked email identity and active sign-in sessions, synchronized progress, inventory, achievements, gameplay and analytics records, migration and synchronization records, and giveaway entries. The in-game flow also clears this device's local player data.</p>
  <h2>Records that may remain</h2>
  <p>The game service keeps a deleted-account marker with the sign-in identity removed and the player-facing ID replaced. The current deletion flow also retains some account-linked game economy and purchase records, including the coin wallet and ledger, reward claims, redemptions, verified progress, ad-reward sessions, purchase verification records and inactive entitlements. Minimal security and audit records may also remain for balance integrity, purchase/refund reconciliation, abuse prevention, disputes or legal obligations. The retained game economy and purchase records do not currently have an automatic expiry. Contact support to request a review of retained information. Google Play may separately retain purchase records under its own policies.</p>
  <p>Read the <a href="/privacy-policy">Arrows Logic Escape Privacy Policy</a> or contact <a href="mailto:support@kenoratech.com">support@kenoratech.com</a> with questions.</p>
  <footer><a href="https://kenoratech.com">KenoraTech official website</a></footer>
</main></body>
</html>`;
