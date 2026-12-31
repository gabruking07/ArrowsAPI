import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRefundRecovery } from './play-refunds.js';

test('refund recovery reverses available coins and records the shortfall', () => {
  assert.deepEqual(calculateRefundRecovery(1000, 100, 250), { amountReversed: 250, recoveryShortfall: 650 });
});

test('refund recovery never reverses more than the remaining grant', () => {
  assert.deepEqual(calculateRefundRecovery(1000, 900, 500), { amountReversed: 100, recoveryShortfall: 0 });
});
