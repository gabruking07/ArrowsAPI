export const SUPPORT_CATEGORIES = [
  'Report a Bug',
  'Gameplay Issues',
  'Account & Login Issues',
  'Purchase & Payment Issues',
  'Lost Game Progress',
  'Suggestions & Feedback',
  'General Enquiries',
] as const;

export type SupportCategory = typeof SUPPORT_CATEGORIES[number];

export type SupportDiagnostics = {
  appVersion: string;
  buildNumber: string | null;
  androidVersion: string | null;
  deviceModel: string | null;
};

function oneLine(value: string): string {
  return value.replace(/[\r\n\x00-\x1f\x7f]/g, ' ').slice(0, 160);
}

export function createSupportDraft(input: {
  category: SupportCategory;
  message: string;
  diagnostics: SupportDiagnostics;
  playerId: string | null;
  includePlayerId: boolean;
}): { subject: string; body: string } {
  if (!SUPPORT_CATEGORIES.includes(input.category)) throw new Error('Choose a support category.');
  const message = input.message.trim();
  if (message.length < 10) throw new Error('Please enter at least 10 characters so we can understand the issue.');
  if (message.length > 6000) throw new Error('Please keep your message under 6,000 characters.');
  const { diagnostics } = input;
  const lines = [
    message,
    '',
    '--- Support details (review before sending) ---',
    `Category: ${input.category}`,
    `App version: ${oneLine(diagnostics.appVersion)}`,
  ];
  if (diagnostics.buildNumber) lines.push(`Build number: ${oneLine(diagnostics.buildNumber)}`);
  if (diagnostics.androidVersion) lines.push(`Android version: ${oneLine(diagnostics.androidVersion)}`);
  if (diagnostics.deviceModel) lines.push(`Device model: ${oneLine(diagnostics.deviceModel)}`);
  if (input.includePlayerId && input.playerId) lines.push(`Player ID: ${oneLine(input.playerId)}`);
  // Deliberately allowlist diagnostic fields. Never serialize an account, session, progress, or device object.
  return { subject: `Arrows Logic Escape — ${input.category}`, body: lines.join('\n') };
}
