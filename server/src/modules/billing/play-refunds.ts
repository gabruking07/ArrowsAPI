import { createHmac, randomUUID } from 'node:crypto';
import { RecordSession } from '../../database/record-store.js';
import { env } from '../../config/env.js';
import { Wallet } from '../../database/models/Economy.js';
import { Entitlement, PlayReconciliationState, PlayVoidedPurchase, Purchase } from '../../database/models/Operations.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';
import { billingConfigured, getVoidedPurchasesPage } from './google-play.js';

export function hashPlayPurchaseToken(token: string) {
  return createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(token).digest('hex');
}

export function calculateRefundRecovery(coinsGranted: number, coinsReversed: number, walletBalance: number) {
  const remainingGrant = Math.max(0, coinsGranted - coinsReversed);
  const amountReversed = Math.min(Math.max(0, walletBalance), remainingGrant);
  return { amountReversed, recoveryShortfall: remainingGrant - amountReversed };
}

export async function applyPlayPurchaseRefund(input: {
  tokenHash: string;
  eventKey: string;
  orderId?: string;
  voidedTimeMillis?: string;
  voidedReason?: number;
}) {
  const session = new RecordSession();
  let result: { matched: boolean; duplicate: boolean; amountReversed: number; recoveryShortfall: number } = { matched: false, duplicate: false, amountReversed: 0, recoveryShortfall: 0 };
  try {
    await session.withTransaction(async () => {
      const currentEvent = await PlayVoidedPurchase.findOne({ tokenHash: input.tokenHash }).select('+tokenHash').session(session);
      if (currentEvent?.status === 'applied') {
        result = { matched: true, duplicate: true, amountReversed: currentEvent.amountReversed, recoveryShortfall: currentEvent.recoveryShortfall };
        return;
      }

      const purchase = await Purchase.findOne({ tokenHash: input.tokenHash }).select('+tokenHash').session(session);
      if (!purchase) {
        if (!currentEvent) await PlayVoidedPurchase.create([{
          eventKey: input.eventKey, tokenHash: input.tokenHash, orderId: input.orderId ?? '',
          voidedTimeMillis: input.voidedTimeMillis ?? '', voidedReason: input.voidedReason ?? null, status: 'unmatched',
        }], { session });
        result = { matched: false, duplicate: Boolean(currentEvent), amountReversed: 0, recoveryShortfall: 0 };
        return;
      }

      let amountReversed = 0;
      let recoveryShortfall = 0;
      if (purchase.state !== 'refunded' && purchase.state !== 'revoked' && purchase.coinsGranted > 0) {
        const wallet = await Wallet.findOne({ playerId: purchase.playerId }).session(session);
        const recovery = calculateRefundRecovery(purchase.coinsGranted, purchase.coinsReversed ?? 0, wallet?.balance ?? 0);
        amountReversed = recovery.amountReversed;
        recoveryShortfall = recovery.recoveryShortfall;
        if (amountReversed > 0) {
          await applyWalletDelta({
            playerId: purchase.playerId, amount: -amountReversed, type: 'refund', source: 'google_play_refund',
            referenceId: String(purchase._id), idempotencyKey: `play-refund:${input.tokenHash}`, reason: 'Google Play voided purchase', session,
          });
        }
        if (recoveryShortfall > 0) await applyWalletDelta({
          playerId: purchase.playerId, amount: 0, debtChange: recoveryShortfall, type: 'refund', source: 'google_play_refund_debt',
          referenceId: String(purchase._id), idempotencyKey: `play-refund-debt:${input.tokenHash}`, reason: 'Unrecovered refunded coin balance', session,
        });
      }

      purchase.state = 'refunded';
      purchase.coinsReversed = Math.min(purchase.coinsGranted, (purchase.coinsReversed ?? 0) + amountReversed);
      purchase.coinRecoveryShortfall = Math.max(purchase.coinRecoveryShortfall ?? 0, recoveryShortfall);
      await purchase.save({ session });
      if (purchase.entitlement) await Entitlement.updateOne({ playerId: purchase.playerId, purchaseId: purchase._id, active: true }, { $set: { active: false, revokedAt: new Date() } }, { session });

      const eventValues = {
        eventKey: currentEvent?.eventKey ?? input.eventKey, tokenHash: input.tokenHash, orderId: input.orderId || purchase.orderId || '',
        voidedTimeMillis: input.voidedTimeMillis ?? '', voidedReason: input.voidedReason ?? null,
        status: 'applied', purchaseId: purchase._id, amountReversed, recoveryShortfall, processedAt: new Date(),
      };
      if (currentEvent) await Object.assign(currentEvent, eventValues).save({ session });
      else await PlayVoidedPurchase.create([eventValues], { session });
      result = { matched: true, duplicate: false, amountReversed, recoveryShortfall };
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      const event = await PlayVoidedPurchase.findOne({ tokenHash: input.tokenHash }).select('-tokenHash').lean();
      if (event?.status === 'applied') return { matched: true, duplicate: true, amountReversed: event.amountReversed, recoveryShortfall: event.recoveryShortfall };
    }
    throw error;
  } finally { await session.endSession(); }
  return result;
}

let pollTimer: ReturnType<typeof setInterval> | undefined;
let pollRunning = false;

export async function reconcileVoidedPurchasesOnce() {
  if (pollRunning) return;
  pollRunning = true;
  const now = new Date();
  const lockOwner = randomUUID();
  let leaseUntil = new Date(now.getTime() + 120_000);
  let state;
  try {
    if (!await billingConfigured()) return;
    try {
      state = await PlayReconciliationState.findOneAndUpdate(
        { key: 'voided-purchases', $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
        { $set: { lockOwner, lockedUntil: leaseUntil }, $setOnInsert: { key: 'voided-purchases' } },
        { new: true, upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code === 11000) return;
      throw error;
    }
    if (!state) return;
    const startTime = Math.max(Date.now() - 30 * 86_400_000 + 60_000, state.windowStartTimeMillis || state.cursorTimeMillis - 60_000);
    const endTime = state.windowEndTimeMillis || Date.now();
    if (!state.windowStartTimeMillis || !state.windowEndTimeMillis) {
      await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { windowStartTimeMillis: startTime, windowEndTimeMillis: endTime, pageToken: '' } });
    }
    let pageToken: string | undefined = state.pageToken || undefined;
    let completeWindow = false;
    for (let page = 0; page < 20; page += 1) {
      const response = await getVoidedPurchasesPage({ startTime, endTime, ...(pageToken ? { pageToken } : {}) });
      for (const entry of response.voidedPurchases ?? []) {
        // Requests are restricted to in-app products; returned entries omit productType.
        if (!entry.purchaseToken || entry.purchaseToken.length > 4096) continue;
        const tokenHash = hashPlayPurchaseToken(entry.purchaseToken);
        await applyPlayPurchaseRefund({ tokenHash, eventKey: `google-voided:${tokenHash}`, orderId: entry.orderId, voidedTimeMillis: entry.voidedTimeMillis, voidedReason: entry.voidedReason });
      }
      pageToken = response.tokenPagination?.nextPageToken;
      await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { pageToken: pageToken ?? '' } });
      if (!pageToken) { completeWindow = true; break; }
      leaseUntil = new Date(Date.now() + 120_000);
      await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { lockedUntil: leaseUntil } });
    }
    if (completeWindow) await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { cursorTimeMillis: endTime, windowStartTimeMillis: 0, windowEndTimeMillis: 0, pageToken: '', lockedUntil: null, lockOwner: '' } });
    else await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { lockedUntil: null, lockOwner: '' } });
    console.info(JSON.stringify({ level: 'info', event: 'play.voided_reconciliation.complete', startTime, endTime }));
  } catch (error) {
    const issue = error as Error & { code?: string | number };
    console.error(JSON.stringify({ level: 'error', event: 'play.voided_reconciliation.failed', code: issue.code ?? 'PROVIDER_ERROR' }));
    if (state) await PlayReconciliationState.updateOne({ key: 'voided-purchases', lockOwner }, { $set: { lockedUntil: null, lockOwner: '' } }).catch(() => undefined);
  } finally { pollRunning = false; }
}

export function startVoidedPurchaseReconciliation() {
  if (pollTimer) return () => undefined;
  void reconcileVoidedPurchasesOnce();
  pollTimer = setInterval(() => void reconcileVoidedPurchasesOnce(), 6 * 60 * 60_000);
  pollTimer.unref();
  return async () => {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = undefined;
    const deadline = Date.now() + 8_000;
    while (pollRunning && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));
  };
}

