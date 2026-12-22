import assert from 'node:assert/strict';
import test from 'node:test';

process.env.PLAYER_TOKEN_PEPPER ||= 'unit-test-player-pepper-not-production';
process.env.CONFIG_ENCRYPTION_KEY ||= 'unit-test-config-encryption-key-not-production';
process.env.ADMIN_SERVICE_SECRET ||= 'unit-test-admin-service-secret-not-production';
const { calculateRefundRecovery } = await import('./play-refunds.js');

test('refund recovery reverses available coins and records the shortfall', () => {
  assert.deepEqual(calculateRefundRecovery(1000, 100, 250), { amountReversed: 250, recoveryShortfall: 650 });
});

test('refund recovery never reverses more than the remaining grant', () => {
  assert.deepEqual(calculateRefundRecovery(1000, 900, 500), { amountReversed: 100, recoveryShortfall: 0 });
});
