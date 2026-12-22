import { Router } from 'express';
import { RecordSession } from '../database/record-store.js';
import { z } from 'zod';
import { Achievement, PlayerAchievement, RewardClaim, Wallet } from '../database/models/Economy.js';
import { ArrowsAudit } from '../database/models/Operations.js';
import { GameplayCompletion } from '../database/models/Operations.js';
import { Player } from '../database/models/Player.js';
import { requirePlayer } from '../middleware/player.js';
import { getAchievementProgress } from './achievement-service.js';
import { applyWalletDelta } from './economy/wallet-ledger.js';

const ruleSchema = z.object({ kind: z.enum(['campaign_levels', 'daily_completions', 'challenge_completions']), threshold: z.number().int().min(1).max(100_000), rewardCoins: z.number().int().min(0).max(100_000).default(0) }).strict();
const definitionSchema = z.object({ achievementId: z.string().regex(/^[a-z0-9_-]{1,80}$/), name: z.string().trim().min(1).max(120), description: z.string().max(1000), rule: ruleSchema, active: z.boolean().default(true), reason: z.string().trim().min(8).max(500) }).strict();
const supportedDefaults = [
  { achievementId: 'first', name: 'First Clear', description: 'Clear your first verified puzzle.', rule: { kind: 'campaign_levels', threshold: 1, rewardCoins: 0 } },
  { achievementId: 'daily', name: 'Daily Dedication', description: 'Complete seven verified daily challenges.', rule: { kind: 'daily_completions', threshold: 7, rewardCoins: 0 } },
  { achievementId: 'master', name: 'Puzzle Master', description: 'Clear 30 verified campaign levels.', rule: { kind: 'campaign_levels', threshold: 30, rewardCoins: 0 } },
  { achievementId: 'century', name: 'Century', description: 'Clear 100 verified campaign levels.', rule: { kind: 'campaign_levels', threshold: 100, rewardCoins: 0 } },
  { achievementId: 'grandmaster', name: 'Grandmaster', description: 'Clear 500 verified campaign levels.', rule: { kind: 'campaign_levels', threshold: 500, rewardCoins: 0 } },
  { achievementId: 'legend', name: 'Legend', description: 'Clear 2,000 verified campaign levels.', rule: { kind: 'campaign_levels', threshold: 2000, rewardCoins: 0 } },
];

export async function seedAchievementDefinitions() {
  for (const definition of supportedDefaults) await Achievement.updateOne({ achievementId: definition.achievementId }, { $setOnInsert: { ...definition, active: true } }, { upsert: true });
}

export const achievementRouter = Router();
achievementRouter.get('/achievements', async (_req, res) => {
  const items = await Achievement.find({ active: true }).select('achievementId name description rule').sort({ achievementId: 1 }).lean();
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({ data: { items } });
});

achievementRouter.get('/achievements/me', requirePlayer, async (req, res) => {
  const [items, earned, player] = await Promise.all([
    Achievement.find({ active: true }).select('achievementId name description rule').sort({ achievementId: 1 }).lean(),
    PlayerAchievement.find({ playerId: req.player!.id }).select('achievementId achievedAt trust rewardCoinsSnapshot claimStatus rewardClaimedAt').lean(),
    Player.findById(req.player!.id).select('publicId').lean(),
  ]);
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const countsList = await GameplayCompletion.aggregate([
    { $match: { playerId: player._id, status: 'verified' } },
    { $group: { _id: '$mode', count: { $sum: 1 } } },
  ]);
  const counts = {
    campaign_levels: countsList.find((item) => item._id === 'campaign')?.count ?? 0,
    daily_completions: countsList.find((item) => item._id === 'daily')?.count ?? 0,
    challenge_completions: countsList.find((item) => item._id === 'challenge')?.count ?? 0,
  };
  const earnedById = new Map(earned.map((item) => [item.achievementId, item]));
  res.json({ data: { items: items.map((item) => {
    const record = earnedById.get(item.achievementId);
    return { ...item, progress: getAchievementProgress(item.rule, counts), unlocked: record?.trust === 'server_verified', legacyReported: record?.trust === 'client_reported_unverified', achievedAt: record?.trust === 'server_verified' ? record.achievedAt : null, rewardCoins: record?.rewardCoinsSnapshot ?? 0, claimStatus: record?.claimStatus ?? 'no_reward', claimable: record?.trust === 'server_verified' && record.claimStatus === 'available' };
  }) } });
});

achievementRouter.post('/achievements/:achievementId/claim', requirePlayer, async (req, res) => {
  const achievementId = String(req.params.achievementId || '');
  if (!/^[a-z0-9_-]{1,80}$/.test(achievementId)) return res.status(404).json({ error: { code: 'ACHIEVEMENT_NOT_FOUND', message: 'Achievement was not found.' } });
  const session = new RecordSession();
  let result: { claimed: boolean; duplicate: boolean; legacyGranted: boolean; amount: number; balance: number; revision: number } | undefined;
  try {
    await session.withTransaction(async () => {
      const record = await PlayerAchievement.findOne({ playerId: req.player!.id, achievementId }).session(session);
      if (!record || record.trust !== 'server_verified') throw Object.assign(new Error('This achievement has not been earned by verified gameplay.'), { status: 409, code: 'ACHIEVEMENT_NOT_UNLOCKED' });
      const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).lean();
      const rewardKey = `achievement:${achievementId}`;
      const existing = await RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'achievement', rewardKey }).session(session).lean();
      if (existing || record.claimStatus === 'claimed' || record.claimStatus === 'legacy_granted') {
        const legacyGranted = Boolean(existing) || record.claimStatus === 'legacy_granted';
        if (record.claimStatus === 'available') { record.claimStatus = 'legacy_granted'; record.rewardClaimedAt = existing?.claimedAt ?? new Date(); await record.save({ session }); }
        result = { claimed: true, duplicate: true, legacyGranted, amount: existing?.amount ?? 0, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 };
        return;
      }
      const amount = record.rewardCoinsSnapshot;
      if (!Number.isSafeInteger(amount) || amount <= 0) throw Object.assign(new Error('This achievement has no coin reward to claim.'), { status: 409, code: 'ACHIEVEMENT_NO_REWARD' });
      const walletChange = await applyWalletDelta({ playerId: req.player!.id, amount, type: 'reward', source: 'achievement', referenceId: achievementId, idempotencyKey: `achievement:${req.player!.id}:${achievementId}`, session });
      await RewardClaim.create([{ playerId: req.player!.id, rewardType: 'achievement', rewardKey, amount: walletChange.duplicate ? 0 : amount, referenceId: achievementId }], { session });
      record.claimStatus = walletChange.duplicate ? 'legacy_granted' : 'claimed';
      record.rewardClaimedAt = new Date();
      await record.save({ session });
      result = { claimed: true, duplicate: walletChange.duplicate, legacyGranted: walletChange.duplicate, amount: walletChange.duplicate ? 0 : amount, balance: walletChange.balance, revision: walletChange.revision };
    });
    return res.json({ data: result });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: number | string };
    return res.status(issue.status ?? (issue.code === 11000 ? 409 : 503)).json({ error: { code: typeof issue.code === 'string' ? issue.code : 'ACHIEVEMENT_CLAIM_FAILED', message: issue.status ? issue.message : 'Achievement reward could not be claimed.' } });
  } finally { await session.endSession(); }
});

export const adminAchievementRouter = Router();
adminAchievementRouter.get('/achievements', async (_req, res) => {
  const items = await Achievement.find().sort({ achievementId: 1 }).lean();
  res.json({ data: { items } });
});
adminAchievementRouter.post('/achievements', async (req, res) => {
  const parsed = definitionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Achievement definition is invalid.' } });
  const { reason, ...definition } = parsed.data;
  try {
    const [item] = await Achievement.create([{ ...definition, rule: definition.rule }]);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'achievement.create', target: definition.achievementId, reason, after: { name: item?.name, description: item?.description, rule: item?.rule, active: item?.active }, requestId: req.get('x-request-id') || '' });
    res.status(201).json({ data: item });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return res.status(409).json({ error: { code: 'ACHIEVEMENT_EXISTS', message: 'Achievement ID already exists.' } });
    throw error;
  }
});
adminAchievementRouter.patch('/achievements/:achievementId', async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(120).optional(), description: z.string().max(1000).optional(), rule: ruleSchema.optional(), active: z.boolean().optional(), reason: z.string().trim().min(8).max(500) }).strict().refine((value) => value.name !== undefined || value.description !== undefined || value.rule !== undefined || value.active !== undefined).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Achievement update is invalid.' } });
  const before = await Achievement.findOne({ achievementId: req.params.achievementId }).lean();
  if (!before) return res.status(404).json({ error: { code: 'ACHIEVEMENT_NOT_FOUND', message: 'Achievement was not found.' } });
  const { reason, ...changes } = parsed.data;
  const item = await Achievement.findOneAndUpdate({ achievementId: req.params.achievementId }, { $set: changes }, { new: true, runValidators: true }).lean();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'achievement.update', target: req.params.achievementId, reason, before: { name: before.name, rule: before.rule, active: before.active }, after: { name: item?.name, rule: item?.rule, active: item?.active }, requestId: req.get('x-request-id') || '' });
  res.json({ data: item });
});
