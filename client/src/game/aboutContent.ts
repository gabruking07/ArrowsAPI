export type AboutPage = 'main' | 'support' | 'privacy' | 'terms' | 'notices';

export function getAboutBackPage(page: AboutPage): AboutPage | null {
  if (page === 'notices') return 'terms';
  return page === 'main' ? null : 'main';
}

export const ABOUT_DESCRIPTION = "Welcome to Arrows Logic Escape — a world where every direction leads to a new possibility. Explore cleverly designed puzzles that challenge your thinking, patience and strategic skills. From simple beginnings to complex challenges, each level brings a new experience. Whether you're taking a quick break or pushing your puzzle-solving abilities to the limit, Arrows Logic Escape is designed to keep your mind engaged and every victory satisfying.";

export const ABOUT_LABELS = {
  English: {
    website: 'Official Website', contact: 'Contact & Support', terms: 'Terms & Conditions', rate: 'Rate Our Game', share: 'Share Game',
    developedBy: 'Developed by Raj Patel', publishedBy: 'Published by KenoraTech', footer: 'Made with passion in India 🇮🇳', allRights: 'All rights reserved.', version: 'Version',
  },
  Hindi: {
    website: 'आधिकारिक वेबसाइट', contact: 'संपर्क और सहायता', terms: 'नियम और शर्तें', rate: 'हमारे गेम को रेट करें', share: 'गेम शेयर करें',
    developedBy: 'डेवलपर: Raj Patel', publishedBy: 'प्रकाशक: KenoraTech', footer: 'भारत में लगन से बनाया गया 🇮🇳', allRights: 'सर्वाधिकार सुरक्षित।', version: 'संस्करण',
  },
  Gujarati: {
    website: 'સત્તાવાર વેબસાઇટ', contact: 'સંપર્ક અને સહાય', terms: 'નિયમો અને શરતો', rate: 'અમારી ગેમને રેટ કરો', share: 'ગેમ શેર કરો',
    developedBy: 'ડેવલપર: Raj Patel', publishedBy: 'પ્રકાશક: KenoraTech', footer: 'ભારતમાં ઉત્સાહથી બનાવ્યું 🇮🇳', allRights: 'બધા અધિકારો સુરક્ષિત.', version: 'સંસ્કરણ',
  },
};

export const TERMS_UPDATED_AT = '2026-12-04';

// Before publication, legal counsel must review eligibility/age, virtual-item rights,
// refunds/recovery, suspension, data retention, warranties/liability and jurisdiction.
// No company registration, exclusive venue, forced arbitration, or blanket refund waiver is asserted.
export const TERMS_SECTIONS: readonly { title: string; paragraphs: readonly string[] }[] = [
  {
    title: '1. Introduction',
    paragraphs: [
      'These Terms & Conditions govern your use of Arrows Logic Escape (the game), developed by Raj Patel and published by KenoraTech in India. They cover the Android game, player accounts, connected game services and optional purchases. Our website is https://kenoratech.com and our support address is support@kenoratech.com.',
      'The Privacy Policy in About explains how game and account information is handled. These terms do not replace any mandatory rights you have under applicable law.',
    ],
  },
  {
    title: '2. Acceptance of Terms',
    paragraphs: [
      'Please read these terms before using the game. By using it, you agree to these terms to the extent that you have legal capacity to do so. If you do not agree, stop using the game. A parent or legal guardian must provide any consent required by law for a child in their care.',
      'Purchase conditions shown in Google Play and any specific conditions displayed for an in-game offer also apply to that transaction. Mandatory consumer law takes precedence over conflicting wording in these terms.',
    ],
  },
  {
    title: '3. Eligibility and Age Requirements',
    paragraphs: [
      'You must meet the age and consent requirements that apply where you live and comply with the age rating displayed for the game in your store. If you are below the age of legal majority, use the game with the involvement of a parent or legal guardian where required. Purchases must be made by a person legally entitled to authorize them.',
      'A store age rating describes content suitability; it does not by itself establish capacity to enter a contract. These terms do not claim that the game verifies every player’s age.',
    ],
  },
  {
    title: '4. Player Accounts',
    paragraphs: [
      'The game supports email sign-in using verification codes and account-linked progress. Use an email address you control. Keep verification codes and account access private, and notify support if you suspect unauthorized access. Support will not ask for your password, verification code or authentication token.',
      'You are responsible for activity you authorize on your account. You may sign out and manage available account controls through the game. Do not impersonate another person or access an account without permission.',
    ],
  },
  {
    title: '5. Acceptable Use',
    paragraphs: [
      'Use the game for lawful personal entertainment and interact with its services fairly. Follow the rules shown for puzzles, challenges, rewards and purchases. Send accurate information when requesting help and avoid including information about other people without their permission.',
    ],
  },
  {
    title: '6. Prohibited Activities',
    paragraphs: [
      'Do not manipulate balances, purchase receipts, reward claims, completion records or synchronization requests; automate abusive requests; exploit defects for repeated rewards; interfere with service availability; distribute malicious code; or bypass account or payment security. Do not sell, transfer or trade accounts, coins or in-game items through unauthorized services.',
      'Do not copy or distribute the game or reverse engineer it except where applicable law or a third-party software license permits that activity. Report suspected defects to support instead of exploiting them.',
    ],
  },
  {
    title: '7. Gameplay and Game Progress',
    paragraphs: [
      'Arrows Logic Escape includes arrow puzzles, campaign progress, daily challenges, challenge modes, achievements and in-game customization. Progress such as completed levels, stars and preferences is stored on your device, and supported account data can be synchronized with connected services.',
      'Clearing app data, uninstalling, device loss or an unsynchronized session can cause loss of local information. We will investigate reported progress problems but cannot promise recovery of data that was never saved or synchronized. This does not limit rights relating to paid content.',
    ],
  },
  {
    title: '8. Data Synchronization',
    paragraphs: [
      'Sign-in, cloud synchronization and server-verified rewards require a working connection. Some gameplay remains available offline; pending changes may synchronize after connection is restored. Do not assume that signing in on another device includes changes that have not yet synchronized.',
      'The service validates protected balances, purchases and rewards. It may reject invalid, duplicate or conflicting requests or reconcile data to verified records. Contact support if a reconciliation appears incorrect. No support draft includes your player ID unless you choose to include it.',
    ],
  },
  {
    title: '9. Virtual Currency and In-Game Items',
    paragraphs: [
      'Arrow Coins and virtual items are digital game benefits usable within Arrows Logic Escape. They can be earned, granted through valid promotions or purchased where offered. They are not money, do not earn interest, and have no cash-out or player-to-player transfer facility.',
      'The amount, cost and use of an item are shown in the game or purchase confirmation. Coins spent on supported actions or items are deducted from your balance. We may correct demonstrably erroneous or fraudulent grants while respecting applicable consumer rights and valid purchases. Do not purchase virtual items on the assumption that they can be resold or redeemed for real money.',
    ],
  },
  {
    title: '10. In-App Purchases',
    paragraphs: [
      'The Android game offers optional one-time purchases, including Remove Ads and coin packs, through Google Play Billing. Review the product, price, currency and any applicable taxes in Google Play’s confirmation before authorizing payment. Availability and localized prices may vary.',
      'Purchases are subject to store processing and verification. We do not receive your full payment-card information. Use Restore Purchase for supported non-consumable entitlements with the relevant store account; consumed coins are not a repeatedly restorable purchase. Contact support about paid content that was not delivered.',
    ],
  },
  {
    title: '11. Refunds and Cancellations',
    paragraphs: [
      'Refund eligibility depends on applicable law and Google Play’s current refund rules. You may request a refund through Google Play or contact support for a delivery or payment issue. We do not promise that every request will be approved, and we do not impose a blanket exclusion of statutory refunds or remedies.',
      'When Google Play reports a refunded, revoked or voided purchase, the game may revoke the related entitlement and reverse the corresponding purchased coins. If those coins have already been spent, the service can record the unrecovered amount against later coin credits. Contact support if you dispute the adjustment. Account deletion does not itself request or process a store refund.',
    ],
  },
  {
    title: '12. Advertisements and Rewarded Ads',
    paragraphs: [
      'The free game may display banner, interstitial and app-open advertisements supplied by Google AdMob. Optional rewarded advertisements offer the benefit described before you choose to view them. Ad availability, loading and verification can depend on your connection, device and the ad provider.',
      'A reward is granted after the required completion and verification conditions are met. Opening or abandoning an advertisement does not guarantee a reward. If a completed ad did not provide its advertised benefit, contact support. Advertising and consent controls are described in the Privacy Policy and available settings. Remove Ads removes the advertising covered by that product; any optional offer must be clearly presented.',
    ],
  },
  {
    title: '13. Redeem Codes and Promotional Rewards',
    paragraphs: [
      'Where a redeem code or reward is offered, its displayed conditions can include a start date, expiry, eligible level, redemption limit and one claim per player. A code may become unavailable when its valid period or redemption allocation ends. Codes are not guaranteed to remain available indefinitely.',
      'Daily and achievement rewards are granted only after their eligibility conditions are met and verified. Duplicate claims, fabricated completions and altered device or request data do not create an entitlement. No cash prize, giveaway entry or future feature is promised by these terms; features marked Coming soon are unavailable until actually released.',
    ],
  },
  {
    title: '14. Intellectual Property Rights',
    paragraphs: [
      'The game name, original artwork, puzzle presentation, software and other original content are protected by applicable intellectual property law and belong to their respective owners. You receive permission to install and use the game for its intended personal use, subject to these terms and applicable law.',
      'Third-party software remains governed by its own licenses. Those licenses, copyright notices and source-availability information are included in the third-party legal notices linked below; these terms do not restrict rights granted by those licenses.',
    ],
  },
  {
    title: '15. Third-Party Services',
    paragraphs: [
      'The game uses services including Google Play Billing, Google AdMob and Resend for email verification, as applicable. Opening the official website or an email draft uses your device’s browser or email application. Their availability, privacy practices and terms are controlled by their respective providers.',
      'Opening a support draft does not send an email. Review its contents and send it yourself using your chosen email application. The game does not use the support form to send credentials or to charge you.',
    ],
  },
  {
    title: '16. Account Suspension and Termination',
    paragraphs: [
      'We may restrict or suspend access when reasonably necessary to address account compromise, fraudulent payments, serious misuse, security risks or legal obligations. Where practical and lawful, we will explain the reason and provide an opportunity to contact support and challenge a mistake.',
      'Restrictions should be proportionate to the circumstances. Suspension does not remove mandatory consumer rights or automatically forfeit lawful refund claims. You can stop using the game at any time.',
    ],
  },
  {
    title: '17. Account Deletion',
    paragraphs: [
      'The account deletion control in Profile requires confirmation and a connection. Deletion removes linked sign-in identities and synchronized progress, inventory, sessions and related gameplay data, and deactivates account entitlements. It is different from signing out and may make progress unrecoverable.',
      'Some transaction, refund, fraud-prevention or audit records may remain where reasonably required for service integrity or legal obligations, as described by the applicable privacy information. Contact support for deletion questions. Deleting a game account does not delete your Google account or reverse a completed Google Play transaction.',
    ],
  },
  {
    title: '18. Game Updates and Availability',
    paragraphs: [
      'We may release fixes, balance changes, security updates and new content. Store compatibility, online services and device support can change. Maintenance, connectivity failures or third-party outages can temporarily affect sign-in, purchases, advertisements, rewards or synchronization.',
      'We aim to provide reasonable notice of material changes when practical. No feature labeled Coming soon is a promise of a particular release date. Changes affecting paid content remain subject to applicable consumer law and appropriate remedies.',
    ],
  },
  {
    title: '19. Disclaimer of Warranties',
    paragraphs: [
      'We take reasonable care in providing the game, but cannot guarantee uninterrupted service, compatibility with every device, an absence of defects, or recovery of unsaved data. Any limitation on warranties applies only to the extent permitted by law.',
      'Nothing in these terms excludes statutory guarantees, rights to goods or services of required quality, or remedies that cannot legally be waived.',
    ],
  },
  {
    title: '20. Limitation of Liability',
    paragraphs: [
      'Responsibility for loss depends on the circumstances and applicable law, including whether the loss was reasonably foreseeable and caused by a failure to exercise required care. We do not accept responsibility for losses caused solely by your unauthorized modifications, misuse or events beyond reasonable control, except where the law provides otherwise.',
      'These terms do not exclude or limit liability for fraud, deliberate misconduct, personal injury where it cannot lawfully be limited, or any other liability or consumer remedy that applicable law does not permit us to exclude. No fixed compensation cap is imposed by these terms.',
    ],
  },
  {
    title: '21. Applicable Law and Dispute Resolution',
    paragraphs: [
      'These terms are intended to operate under the laws of India, subject to mandatory protections that apply to you in your place of residence. First contact support@kenoratech.com with the issue so we can try to resolve it informally.',
      'You retain access to courts, consumer commissions, regulators and other remedies available under applicable law. These terms do not require forced arbitration, waive collective remedies where protected by law, or impose an exclusive court that removes your mandatory consumer rights.',
    ],
  },
  {
    title: '22. Changes to Terms & Conditions',
    paragraphs: [
      'We may update these terms to reflect changes to the game, services or applicable requirements. The last-updated date identifies the version presented here. We will provide appropriate notice of material changes where required and obtain any consent that the law requires.',
      'Changes do not retrospectively remove accrued rights or statutory remedies. If you disagree with an update, you may stop using the game and contact support about your account and any affected purchase.',
    ],
  },
  {
    title: '23. Contact Information',
    paragraphs: [
      'Game: Arrows Logic Escape. Developer: Raj Patel. Publisher: KenoraTech. Country: India. Website: https://kenoratech.com. Support: support@kenoratech.com.',
      'Use About → Contact & Support to prepare an email for a bug, gameplay issue, sign-in problem, purchase issue, lost progress, suggestion or general enquiry. Include only information relevant to the issue. Never send passwords, verification codes, authentication tokens or full payment details.',
    ],
  },
];
