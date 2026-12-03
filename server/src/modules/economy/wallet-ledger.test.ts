import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateWalletApplication } from './wallet-ledger.js';

test('wallet credits repay refund debt before increasing spendable balance', () => {
  assert.deepEqual(calculateWalletApplication({ amount: 80, balance: 20, debtBalance: 60, type: 'reward' }), {
    balance: 40, debtBalance: 0, balanceDelta: 20, debtApplied: 60,
  });
});

test('spending is blocked while refunded coins remain unrecovered', () => {
  assert.throws(() => calculateWalletApplication({ amount: -1, balance: 100, debtBalance: 5, type: 'spend' }), (error: unknown) => (error as { code?: string }).code === 'WALLET_RECOVERY_RESTRICTION');
});

test('refund reversal caps at the existing wallet balance', () => {
  assert.throws(() => calculateWalletApplication({ amount: -51, balance: 50, debtBalance: 0, type: 'refund' }), (error: unknown) => (error as { code?: string }).code === 'INSUFFICIENT_COINS');
});

test('wallet balance overflow and unsafe values are rejected', () => {
  assert.throws(() => calculateWalletApplication({ amount: 1, balance: 1_000_000_000, debtBalance: 0, type: 'reward' }), (error: unknown) => (error as { code?: string }).code === 'WALLET_LIMIT_REACHED');
  assert.throws(() => calculateWalletApplication({ amount: Number.MAX_SAFE_INTEGER + 1, balance: 0, debtBalance: 0, type: 'reward' }), (error: unknown) => (error as { code?: string }).code === 'WALLET_DELTA_INVALID');
});
