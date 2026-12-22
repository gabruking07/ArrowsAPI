import { createHash } from 'node:crypto';
import type { DocumentReference } from 'firebase-admin/firestore';
import { z } from 'zod';
import { TOTAL_LEVELS } from '../../../../src/game/types.js';
import { calculateWalletApplication } from '../economy/wallet-rules.js';
import { firestoreWalletSchema, readOwnedProjection } from './firestore-cloud-snapshot.js';

const requestSchema = z.object({
  playerId: z.string().trim().min(1).max(80),
  adminId: z.string().trim().min(1).max(128),
  idempotencyKey: z.string().uuid(),
  reason: z.string().trim().min(8).max(500),
  campaignLevel: z.number().int().min(1).max(TOTAL_LEVELS).optional(),
  dailyCompletion: z.iso.date().optional(),
  coinDelta: z.number().int().min(-1_000_000).max(1_000_000).refine((value) => value !== 0).optional(),
}).strict().refine(({ campaignLevel, dailyCompletion, coinDelta }) => campaignLevel !== undefined || dailyCompletion !== undefined || coinDelta !== undefined);

const position = z.number().int().min(1);
const progressSchema = z.object({ unlockedLevel: position, adminRestoredLevel: position, dailyCompletedDates: z.array(z.iso.date()).max(5000) }).partial();
const resultSchema = z.object({
  playerId: z.string(),
  balance: z.number().int().nonnegative(),
  debtBalance: z.number().int().nonnegative(),
  unlockedLevel: position,
  restoredLevel: position,
  dailyCompletion: z.iso.date().nullable(),
  dailyCompletionAdded: z.boolean(),
});

function adjustmentError(message: string, status: number, code: string) {
  return Object.assign(new Error(message), { status, code });
}

export async function adjustFirestorePlayer(game: DocumentReference, request: z.input<typeof requestSchema>) {
  const parsed = requestSchema.safeParse(request);
  if (!parsed.success) throw adjustmentError('Specify a player, reason, and a valid campaign, daily challenge, or coin adjustment.', 400, 'VALIDATION_ERROR');
  const input = parsed.data;
  const actionId = 'admin-recovery-' + input.idempotencyKey.toLowerCase();
  const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const audit = game.collection('auditLogs').doc(actionId);
  const ledger = game.collection('coinTransactions').doc(actionId);
  const now = new Date();

  return game.firestore.runTransaction(async (tx) => {
    const previous = await tx.get(audit);
    if (previous.exists) {
      if (previous.get('requestHash') !== requestHash) {
        throw adjustmentError('This adjustment ID was used for a different request.', 409, 'IDEMPOTENCY_CONFLICT');
      }
      return { ...resultSchema.parse(previous.get('source.after')), duplicate: true };
    }

    const players = await tx.get(game.collection('players').where('source.publicId', '==', input.playerId).limit(2));
    if (players.size > 1) throw adjustmentError('Multiple accounts have that player ID.', 409, 'PLAYER_ID_CONFLICT');
    const profile = players.docs[0];
    if (!profile || profile.get('source.status') !== 'active' || profile.get('source.accountType') !== 'linked') {
      throw adjustmentError('No active player has that Arrows player ID.', 404, 'PLAYER_NOT_FOUND');
    }

    const uid = profile.id;
    const legacyId = profile.get('legacyId');
    if (typeof legacyId !== 'string' || profile.get('uid') !== uid || profile.get('source._id') !== legacyId) {
      throw adjustmentError('The player account mapping is invalid.', 409, 'PLAYER_ID_CONFLICT');
    }

    const state = profile.ref.collection('state');
    const progressRef = state.doc('reportedProgress');
    const walletRef = state.doc('wallet');
    const [progressDoc, walletDoc] = await tx.getAll(progressRef, walletRef);
    if (!progressDoc || !walletDoc) throw new Error('Firestore did not return the requested player state.');
    const progress = readOwnedProjection(progressDoc, progressSchema, uid, legacyId);
    const wallet = readOwnedProjection(walletDoc, firestoreWalletSchema, uid, legacyId);

    const before = {
      unlockedLevel: progress?.unlockedLevel ?? 1,
      restoredLevel: progress?.adminRestoredLevel ?? 1,
      balance: wallet?.balance ?? 0,
      debtBalance: wallet?.debtBalance ?? 0,
    };
    const dates = progress?.dailyCompletedDates ?? [];
    const dailyCompletion = input.dailyCompletion ?? null;
    const dailyCompletionAdded = dailyCompletion !== null && !dates.includes(dailyCompletion);
    if (dailyCompletionAdded && dates.length >= 5000) throw adjustmentError('This player has reached the daily completion history limit.', 409, 'DAILY_HISTORY_LIMIT');
    const unlockedLevel = Math.max(before.unlockedLevel, input.campaignLevel ?? 1);
    const restoredLevel = Math.max(before.restoredLevel, input.campaignLevel ?? 1);
    const adjustment = input.coinDelta === undefined ? null : calculateWalletApplication({
      amount: input.coinDelta, balance: before.balance, debtBalance: before.debtBalance, type: 'adjustment',
    });
    const result = {
      playerId: input.playerId,
      balance: adjustment?.balance ?? before.balance,
      debtBalance: adjustment?.debtBalance ?? before.debtBalance,
      unlockedLevel, restoredLevel, dailyCompletion, dailyCompletionAdded,
    };

    if (unlockedLevel > before.unlockedLevel || restoredLevel > before.restoredLevel || dailyCompletionAdded) {
      tx.set(progressRef, { uid, legacyId, source: {
        playerId: legacyId,
        unlockedLevel,
        adminRestoredLevel: restoredLevel,
        dailyCompletedDates: dailyCompletionAdded ? [...dates, dailyCompletion] : dates,
        syncedAt: now,
      } }, { merge: true });
    }

    if (adjustment && input.coinDelta !== undefined) {
      const revision = (wallet?.revision ?? 0) + 1;
      if (!Number.isSafeInteger(revision)) throw adjustmentError('Wallet revision limit reached.', 409, 'WALLET_LIMIT_REACHED');
      tx.set(walletRef, { uid, legacyId, source: { playerId: legacyId, balance: adjustment.balance, debtBalance: adjustment.debtBalance, revision, updatedAt: now } }, { merge: true });
      tx.create(ledger, { legacyId: actionId, source: {
        _id: actionId, playerId: legacyId, type: 'adjustment', amount: adjustment.balanceDelta, grossAmount: input.coinDelta,
        previousBalance: before.balance, updatedBalance: adjustment.balance, previousDebtBalance: before.debtBalance,
        updatedDebtBalance: adjustment.debtBalance, debtChange: -adjustment.debtApplied, debtApplied: adjustment.debtApplied,
        idempotencyKey: actionId, source: 'admin_player_recovery', adminId: input.adminId, reason: input.reason, createdAt: now,
      } });
    }

    tx.create(audit, { requestHash, legacyId: actionId, source: {
      _id: actionId, adminId: input.adminId, action: 'player.recovery.adjust', target: input.playerId, reason: input.reason,
      before: { ...before, dailyCompletionRecorded: dailyCompletion !== null && !dailyCompletionAdded }, after: result, createdAt: now,
    } });
    return { ...result, duplicate: false };
  });
}
