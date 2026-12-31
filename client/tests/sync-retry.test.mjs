import assert from 'node:assert/strict';
import test from 'node:test';
import { jitteredRetryDelay } from '../src/game/syncRetry.mjs';

test('sync retry jitter stays within the bounded exponential window', () => {
  assert.equal(jitteredRetryDelay(4_000, () => 0), 3_000);
  assert.equal(jitteredRetryDelay(4_000, () => 0.5), 4_000);
  assert.equal(jitteredRetryDelay(4_000, () => 1), 5_000);
});

test('sync retry delay is clamped at one second and five minutes', () => {
  assert.equal(jitteredRetryDelay(0, () => 0), 1_000);
  assert.equal(jitteredRetryDelay(999_999, () => 1), 300_000);
  assert.equal(jitteredRetryDelay(Number.NaN, () => Number.NaN), 1_000);
});
