import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSupportDraft } from '../src/game/supportDraft.ts';
import { getAboutBackPage } from '../src/game/aboutContent.ts';

const diagnostics = {
  appVersion: '1.2.3', buildNumber: '42', androidVersion: '15', deviceModel: 'Test device',
  credential: 'must-not-be-exported', otp: '654321', password: 'private', email: 'private@example.com',
};
const input = { category: 'Account & Login Issues', message: 'Sign-in fails after entering my email.', diagnostics, playerId: 'player-123', includePlayerId: false };

test('support drafts include useful diagnostics and exclude account fields outside the allowlist', () => {
  const draft = createSupportDraft(input);
  assert.equal(draft.subject, 'Arrows Logic Escape — Account & Login Issues');
  assert.match(draft.body, /App version: 1\.2\.3/);
  assert.match(draft.body, /Build number: 42/);
  assert.match(draft.body, /Android version: 15/);
  assert.match(draft.body, /Device model: Test device/);
  for (const privateValue of ['must-not-be-exported', '654321', 'private@example.com', 'player-123']) assert.ok(!draft.body.includes(privateValue));
});

test('player ID is exported only with explicit consent and only when available', () => {
  assert.match(createSupportDraft({ ...input, includePlayerId: true }).body, /Player ID: player-123/);
  assert.doesNotMatch(createSupportDraft({ ...input, includePlayerId: true, playerId: null }).body, /Player ID:/);
  assert.doesNotMatch(createSupportDraft({ ...input, includePlayerId: false }).body, /Player ID:/);
});

test('support validation prevents empty, excessively long, or injected category drafts', () => {
  assert.throws(() => createSupportDraft({ ...input, message: '  ' }), /at least 10/);
  assert.throws(() => createSupportDraft({ ...input, message: 'x'.repeat(6001) }), /6,000/);
  assert.throws(() => createSupportDraft({ ...input, category: 'Other\nBcc: attacker@example.com' }), /category/);
  const draft = createSupportDraft({ ...input, diagnostics: { appVersion: '1.0\nInjected: no', buildNumber: null, deviceModel: null, androidVersion: null } });
  assert.doesNotMatch(draft.body, /\nInjected:/);
  assert.doesNotMatch(draft.body, /Build number:|Android version:|Device model:/);
});

test('every About subpage returns through its parent to Settings without a navigation loop', () => {
  for (const page of ['support', 'privacy', 'terms', 'notices', 'main']) {
    let current = page;
    const visited = new Set();
    while (current !== null) {
      assert.ok(!visited.has(current));
      visited.add(current);
      current = getAboutBackPage(current);
    }
    assert.ok(visited.has('main'));
  }
  assert.equal(getAboutBackPage('notices'), 'terms');
  assert.equal(getAboutBackPage('privacy'), 'main');
});
