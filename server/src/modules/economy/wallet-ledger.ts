import mongoose from 'mongoose';
import { CoinTransaction, Wallet } from '../../database/models/Economy.js';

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

export async function applyWalletDelta(input: {
  playerId: mongoose.Types.ObjectId | string;
  amount: number;
  debtChange?: number;
  type: 'earn' | 'purchase' | 'spend' | 'reward' | 'refund' | 'adjustment' | 'reversal';
  source: string;
  referenceId?: string;
  idempotencyKey: string;
  reason?: string;
  adminId?: string | null;
  session: mongoose.ClientSession;
}) {
  const debtChange = input.debtChange ?? 0;
  if (!Number.isSafeInteger(input.amount) || input.amount > MAX_WALLET_BALANCE || input.amount < -MAX_WALLET_BALANCE || !Number.isSafeInteger(debtChange) || Math.abs(debtChange) > MAX_WALLET_BALANCE || (input.amount === 0 && debtChange === 0) || (input.amount !== 0 && debtChange !== 0)) {
    throw Object.assign(new Error('Wallet change is outside the allowed range.'), { status: 400, code: 'WALLET_DELTA_INVALID' });
  }

  const existing = await CoinTransaction.findOne({ idempotencyKey: input.idempotencyKey }).session(input.session).lean();
  if (existing) {
    const expectedLedgerDebtChange = input.amount > 0 ? -Math.min(input.amount, existing.previousDebtBalance ?? 0) : debtChange;
    if (String(existing.playerId) !== String(input.playerId) || (existing.grossAmount ?? existing.amount) !== input.amount || (existing.debtChange ?? 0) !== expectedLedgerDebtChange || existing.source !== input.source) {
      throw Object.assign(new Error('Idempotency key is already used for a different wallet change.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' });
    }
    const wallet = await Wallet.findOne({ playerId: input.playerId }).session(input.session).select('balance debtBalance revision').lean();
    return { balance: wallet?.balance ?? existing.updatedBalance, debtBalance: wallet?.debtBalance ?? existing.updatedDebtBalance ?? 0, revision: wallet?.revision ?? 0, debtApplied: existing.debtApplied ?? 0, previousBalance: existing.previousBalance, transactionId: String(existing._id), duplicate: true };
  }

  let wallet = await Wallet.findOne({ playerId: input.playerId }).session(input.session);
  if (!wallet) {
    const created = await Wallet.create([{ playerId: input.playerId, balance: 0 }], { session: input.session });
    wallet = created[0] ?? null;
  }
  if (!wallet) throw new Error('Wallet could not be created.');
  const previousBalance = wallet.balance;
  const previousDebtBalance = wallet.debtBalance ?? 0;
  const previousRevision = wallet.revision ?? 0;
  const calculation = input.amount !== 0
    ? calculateWalletApplication({ amount: input.amount, balance: previousBalance, debtBalance: previousDebtBalance, type: input.type })
    : { balance: previousBalance, debtBalance: previousDebtBalance + debtChange, balanceDelta: 0, debtApplied: 0 };
  const { balance, debtBalance, balanceDelta, debtApplied } = calculation;
  if (!Number.isSafeInteger(debtBalance) || debtBalance < 0 || debtBalance > MAX_WALLET_BALANCE) throw Object.assign(new Error('Wallet recovery debt limit reached.'), { status: 409, code: 'WALLET_DEBT_LIMIT_REACHED' });

  const revisionCondition = previousRevision === 0 ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] } : { revision: previousRevision };
  const debtCondition = previousDebtBalance === 0 ? { $or: [{ debtBalance: 0 }, { debtBalance: { $exists: false } }] } : { debtBalance: previousDebtBalance };
  const updated = await Wallet.updateOne({ _id: wallet._id, balance: previousBalance, $and: [revisionCondition, debtCondition] }, { $set: { balance, debtBalance, updatedAt: new Date() }, $inc: { revision: 1 } }, { session: input.session });
  if (updated.modifiedCount !== 1) throw Object.assign(new Error('Wallet changed during this request. Retry safely.'), { status: 409, code: 'WALLET_CONCURRENT_UPDATE' });
  const [transaction] = await CoinTransaction.create([{
    playerId: input.playerId, type: input.type, amount: balanceDelta, grossAmount: input.amount, debtApplied, debtChange: input.amount === 0 ? debtChange : -debtApplied, previousBalance, updatedBalance: balance, previousDebtBalance, updatedDebtBalance: debtBalance,
    source: input.source, referenceId: input.referenceId ?? '', idempotencyKey: input.idempotencyKey,
    adminId: input.adminId ?? null, reason: input.reason ?? '',
  }], { session: input.session });
  if (!transaction) throw new Error('Wallet ledger entry could not be created.');
  return { balance, debtBalance, revision: previousRevision + 1, debtApplied, previousBalance, transactionId: String(transaction._id), duplicate: false };
}
