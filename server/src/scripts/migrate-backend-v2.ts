import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AdRewardSession, GameplayCompletion, VerifiedProgress } from '../database/models/Operations.js';
import { Wallet } from '../database/models/Economy.js';
import { Giveaway, GiveawayParticipant } from '../database/models/Content.js';

const apply = process.argv.includes('--apply');
const migrationId = 'backend-v2-wallet-and-gameplay-indexes';
const lockId = `migration:${migrationId}`;
const databaseName = decodeURIComponent(new URL(env.MONGODB_URI).pathname.replace(/^\//, ''));

if (apply && (!/(^|[_-])test([_-]|$)/i.test(databaseName) || env.NODE_ENV === 'production')) {
  throw new Error('Apply mode is restricted to a non-production database whose name includes a standalone "test" segment.');
}

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
try {
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB database is unavailable.');
  const migrations = db.collection('backend_migrations') as any;
  const [walletsMissingRevision, giveawaysMissingCount, campaignGroups, prior] = await Promise.all([
    Wallet.countDocuments({ revision: { $exists: false } }),
    Giveaway.countDocuments({ entryCount: { $exists: false } }),
    GameplayCompletion.aggregate([{ $match: { mode: 'campaign', status: 'verified' } }, { $group: { _id: '$playerId' } }]).option({ maxTimeMS: 30_000 }),
    migrations.findOne({ _id: migrationId }),
  ]);
  const report = { database: databaseName, migrationId, alreadyApplied: Boolean(prior), walletsMissingRevision, giveawaysMissingCount, playersWithVerifiedCampaignCompletions: campaignGroups.length, mode: apply ? 'apply' : 'dry-run' };
  console.info(JSON.stringify({ event: 'migration.plan', ...report }));
  if (apply && !prior) {
    const now = new Date();
    const owner = randomUUID();
    const locks = db.collection('migration_locks') as any;
    try {
      await locks.updateOne({ _id: lockId, $or: [{ expiresAt: { $lte: now } }, { expiresAt: { $exists: false } }] }, { $set: { owner, expiresAt: new Date(now.getTime() + 5 * 60_000) } }, { upsert: true });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) throw new Error('Another migration process holds the migration lock.');
      throw error;
    }
    const acquired = await locks.findOne({ _id: lockId, owner });
    if (!acquired) throw new Error('Migration lock could not be acquired.');

  try {
    const walletIndexes = await Wallet.collection.indexes();
    if (!walletIndexes.some((index) => index.key?.playerId === 1 && index.unique === true)) await Wallet.collection.createIndex({ playerId: 1 }, { unique: true, name: 'playerId_unique_backend_v2' });
    const verifiedIndexes = await VerifiedProgress.collection.indexes();
    if (!verifiedIndexes.some((index) => index.key?.playerId === 1 && index.unique === true)) await VerifiedProgress.collection.createIndex({ playerId: 1 }, { unique: true, name: 'playerId_unique_backend_v2' });
    const adIndexes = await AdRewardSession.collection.indexes();
    if (!adIndexes.some((index) => index.key?.transactionId === 1 && index.unique === true)) await AdRewardSession.collection.createIndex({ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } }, name: 'transactionId_unique_backend_v2' });
    const participantIndexes = await GiveawayParticipant.collection.indexes();
    if (!participantIndexes.some((index) => index.key?.giveawayId === 1 && index.key?.playerId === 1 && index.unique === true)) await GiveawayParticipant.collection.createIndex({ giveawayId: 1, playerId: 1 }, { unique: true, name: 'giveaway_player_unique_backend_v2' });

    await Wallet.updateMany({ revision: { $exists: false } }, { $set: { revision: 0 } });
    const participantCounts = await GiveawayParticipant.aggregate([{ $group: { _id: '$giveawayId', count: { $sum: 1 } } }]).option({ maxTimeMS: 30_000 });
    for (const item of participantCounts) await Giveaway.updateOne({ giveawayId: item._id }, { $set: { entryCount: item.count } });
    await Giveaway.updateMany({ entryCount: { $exists: false } }, { $set: { entryCount: 0 } });

    const groups = await GameplayCompletion.aggregate([
      { $match: { mode: 'campaign', status: 'verified' } },
      { $group: { _id: '$playerId', puzzleKeys: { $addToSet: '$puzzleKey' } } },
    ]).option({ allowDiskUse: true, maxTimeMS: 60_000 });
    for (const group of groups) {
      const cleared = new Set<string>((group.puzzleKeys as string[]).filter((key) => /^campaign:\d+$/.test(key)));
      let nextLevel = 1;
      while (cleared.has(`campaign:${nextLevel}`)) nextLevel += 1;
      await VerifiedProgress.updateOne({ playerId: group._id as mongoose.Types.ObjectId }, { $setOnInsert: { playerId: group._id as mongoose.Types.ObjectId, campaignUnlockedLevel: nextLevel, verifiedCampaignClears: cleared.size } }, { upsert: true, setDefaultsOnInsert: true });
    }

    await migrations.insertOne({ _id: migrationId, completedAt: new Date(), appliedBy: process.env.USERNAME || process.env.USER || 'unknown', report });
    console.info(JSON.stringify({ event: 'migration.complete', migrationId }));
    } finally {
      await locks.deleteOne({ _id: lockId, owner });
    }
  }
} finally {
  await mongoose.disconnect();
}
