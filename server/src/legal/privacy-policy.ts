import { PRIVACY_POLICY_CONTENT } from '../../../shared/privacy-policy.js';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]!);
}

export function createPrivacyPolicyHtml() {
  const sections = PRIVACY_POLICY_CONTENT.sections.map(({ title, body }, index) => `
    <section aria-labelledby="privacy-section-${index}">
      <h2 id="privacy-section-${index}">${escapeHtml(title)}</h2>
      <p>${escapeHtml(body)}</p>
    </section>`).join('');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f8fafc">
    <meta name="description" content="Privacy and advertising consent information for Arrows Logic Escape.">
    <title>Privacy Policy · Arrows Logic Escape</title>
    <style>
      :root { color-scheme: light; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #172033; background: #f8fafc; }
      * { box-sizing: border-box; }
      body { margin: 0; padding: 36px 18px; }
      main { width: min(100%, 760px); margin: 0 auto; padding: clamp(24px, 6vw, 56px); border: 1px solid #e2e8f0; border-radius: 24px; background: #fff; box-shadow: 0 18px 60px rgb(15 23 42 / 7%); }
      .brand { margin: 0 0 12px; color: #6655d9; font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
      h1 { margin: 0; color: #111827; font-size: clamp(2rem, 7vw, 3rem); letter-spacing: -.04em; line-height: 1.1; }
      .subtitle { margin: 12px 0 32px; color: #64748b; font-size: 1rem; }
      .meta { margin: -24px 0 32px; color: #64748b; font-size: .9rem; }
      article { line-height: 1.7; }
      article > p { margin: 0 0 28px; color: #334155; font-size: 1.05rem; }
      section { margin: 26px 0 0; }
      h2 { margin: 0 0 8px; color: #172033; font-size: 1.05rem; line-height: 1.4; }
      section p { margin: 0; color: #475569; }
      footer { margin-top: 36px; padding-top: 22px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: .92rem; line-height: 1.6; }
      a { color: #5145cd; text-underline-offset: 3px; }
      a:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 3px; border-radius: 2px; }
      @media (max-width: 480px) { body { padding: 14px 10px; } main { border-radius: 18px; } }
      @media print { :root { background: #fff; } body { padding: 0; } main { width: 100%; padding: 0; border: 0; border-radius: 0; box-shadow: none; } }
    </style>
  </head>
  <body>
    <main>
      <header>
        <p class="brand">KenoraTech · Arrows Logic Escape</p>
        <h1>Privacy Policy</h1>
        <p class="subtitle">${escapeHtml(PRIVACY_POLICY_CONTENT.title)}</p>
        <p class="meta">Last updated: December 5, 2026</p>
      </header>
      <article>
        <p>${escapeHtml(PRIVACY_POLICY_CONTENT.summary)}</p>${sections}
      </article>
      <footer>
        <p>Questions about privacy? <a href="mailto:support@kenoratech.com">support@kenoratech.com</a></p>
        <a href="https://kenoratech.com">KenoraTech website</a> · <a href="/delete-account">Request account deletion</a>
      </footer>
    </main>
  </body>
</html>`;
}
