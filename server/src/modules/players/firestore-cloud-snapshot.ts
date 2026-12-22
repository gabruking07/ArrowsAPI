import { Timestamp, type DocumentReference, type DocumentSnapshot } from 'firebase-admin/firestore';
import { z } from 'zod';
import { buildPlayerCloudSnapshot } from './cloud-snapshot.js';

const nonNegativeInteger = z.number().int().nonnegative();
const progressSchema = z.object({
  unlockedLevel: z.number().int().positive(),
  completedLevels: nonNegativeInteger,
  totalCleared: nonNegativeInteger,
  hints: nonNegativeInteger,
  loginStreakCount: nonNegativeInteger,
  lastLoginClaimDate: z.string().nullable(),
  perfectClears: nonNegativeInteger,
  bestStreakAllTime: nonNegativeInteger,
  challengesCompleted: nonNegativeInteger,
  starsByLevel: z.record(z.string(), nonNegativeInteger),
  bestMovesByLevel: z.record(z.string(), nonNegativeInteger),
  dailyCompletedDates: z.array(z.string()),
  unlockedCosmetics: z.array(z.string()),
  customLevels: z.array(z.record(z.string(), z.unknown())),
  settings: z.record(z.string(), z.unknown()),
  clientUpdatedAt: z.instanceof(Timestamp).transform((timestamp) => timestamp.toDate()).nullable(),
}).partial();
export const firestoreWalletSchema = z.object({ balance: nonNegativeInteger, debtBalance: nonNegativeInteger, revision: nonNegativeInteger }).partial();
const profileSchema = z.object({ displayName: z.string().nullish() });
const inventorySchema = z.object({ cosmeticId: z.string().min(1), status: z.enum(['verified', 'legacy_pending_review', 'legacy_rejected']) });
const entitlementSchema = z.object({ entitlement: z.string().min(1) });
const verifiedProgressSchema = z.object({ campaignUnlockedLevel: z.number().int().positive(), verifiedCampaignClears: nonNegativeInteger }).partial();

export function readOwnedProjection<T>(document: DocumentSnapshot, schema: z.ZodType<T>, uid: string, legacyId: string, ownerField = 'source.playerId') {
  if (!document.exists) return null;
  if (document.get('uid') !== uid || document.get('legacyId') !== legacyId
      || document.get(ownerField) !== legacyId) {
    throw new Error('A Firestore save document belongs to another player.');
  }
  const result = schema.safeParse(document.get('source'));
  if (!result.success) throw new Error('A Firestore save document has invalid player data.');
  return result.data;
}

/** Reads one consistent snapshot of a projected Firestore player save for the game API. */
export async function readFirestorePlayerCloudSnapshot(game: DocumentReference, uid: string, legacyId: string) {
  const player = game.collection('players').doc(uid);
  const state = player.collection('state');

  return game.firestore.runTransaction(async (tx) => {
    const [profile, progress, wallet, verifiedProgress] = await tx.getAll(player, state.doc('reportedProgress'), state.doc('wallet'), state.doc('verifiedProgress'));
    if (!profile) throw new Error('Firestore did not return the player profile.');
    if (!profile.exists) return null;
    if (!progress || !wallet || !verifiedProgress) throw new Error('Firestore did not return the requested player state.');

    const [inventory, entitlements] = await Promise.all([
      tx.get(player.collection('inventory')),
      tx.get(player.collection('entitlements').where('source.active', '==', true)),
    ]);
    return buildPlayerCloudSnapshot({
      player: readOwnedProjection(profile, profileSchema, uid, legacyId, 'source._id'),
      savedProgress: readOwnedProjection(progress, progressSchema, uid, legacyId),
      wallet: readOwnedProjection(wallet, firestoreWalletSchema, uid, legacyId),
      verifiedProgress: readOwnedProjection(verifiedProgress, verifiedProgressSchema, uid, legacyId),
      inventory: inventory.docs.flatMap((document) => readOwnedProjection(document, inventorySchema, uid, legacyId) ?? []),
      entitlements: entitlements.docs.flatMap((document) => readOwnedProjection(document, entitlementSchema, uid, legacyId) ?? []),
    });
  }, { readOnly: true });
}
