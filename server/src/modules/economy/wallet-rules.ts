export const MAX_WALLET_BALANCE = 1_000_000_000;

export function calculateWalletApplication(input: { amount: number; balance: number; debtBalance: number; type: 'earn' | 'purchase' | 'spend' | 'reward' | 'refund' | 'adjustment' | 'reversal' }) {
  if (!Number.isSafeInteger(input.balance) || input.balance < 0 || input.balance > MAX_WALLET_BALANCE || !Number.isSafeInteger(input.debtBalance) || input.debtBalance < 0 || input.debtBalance > MAX_WALLET_BALANCE) {
    throw Object.assign(new Error('Wallet state is invalid.'), { status: 409, code: 'WALLET_STATE_INVALID' });
  }
  if (!Number.isSafeInteger(input.amount) || input.amount === 0 || input.amount > MAX_WALLET_BALANCE || input.amount < -MAX_WALLET_BALANCE) {
    throw Object.assign(new Error('Wallet change is outside the allowed range.'), { status: 400, code: 'WALLET_DELTA_INVALID' });
  }
  if (input.amount < 0 && input.debtBalance > 0 && ['spend', 'purchase'].includes(input.type)) {
    throw Object.assign(new Error('Wallet spending is disabled until the refunded coin balance is recovered.'), { status: 409, code: 'WALLET_RECOVERY_RESTRICTION' });
  }
  const debtApplied = input.amount > 0 ? Math.min(input.amount, input.debtBalance) : 0;
  const balanceDelta = input.amount > 0 ? input.amount - debtApplied : input.amount;
  const balance = input.balance + balanceDelta;
  if (balance < 0) throw Object.assign(new Error('Not enough coins.'), { status: 409, code: 'INSUFFICIENT_COINS' });
  if (balance > MAX_WALLET_BALANCE || !Number.isSafeInteger(balance)) throw Object.assign(new Error('Wallet balance limit reached.'), { status: 409, code: 'WALLET_LIMIT_REACHED' });
  return { balance, debtBalance: input.debtBalance - debtApplied, balanceDelta, debtApplied };
}
