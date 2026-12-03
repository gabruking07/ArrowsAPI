import { Router } from 'express';
import { z } from 'zod';
import { Achievement, PlayerAchievement } from '../database/models/Economy.js';
import { ArrowsAudit } from '../database/models/Operations.js';
import { GameplayCompletion } from '../database/models/Operations.js';
import { Player } from '../database/models/Player.js';
import { requirePlayer } from '../middleware/player.js';
import { getAchievementProgress } from './achievement-service.js';

const ruleSchema = z.object({ kind: z.enum(['campaign_levels', 'daily_completions', 'challenge_completions']), threshold: z.number().int().min(1).max(100_000), rewardCoins: z.number().int().min(0).max(100_000).default(0) }).strict();
const definitionSchema = z.object({ achievementId: z.string().regex(/^[a-z0-9_-]{1,80}$/), name: z.string().trim().min(1).max(120), description: z.string().max(1000), rule: ruleSchema, active: z.boolean().default(true) }).strict();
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
    PlayerAchievement.find({ playerId: req.player!.id }).select('achievementId achievedAt trust').lean(),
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
    return { ...item, progress: getAchievementProgress(item.rule, counts), unlocked: record?.trust === 'server_verified', legacyReported: record?.trust === 'client_reported_unverified', achievedAt: record?.trust === 'server_verified' ? record.achievedAt : null };
  }) } });
});

export const adminAchievementRouter = Router();
adminAchievementRouter.get('/achievements', async (_req, res) => {
  const items = await Achievement.find().sort({ achievementId: 1 }).lean();
  res.json({ data: { items } });
});
adminAchievementRouter.post('/achievements', async (req, res) => {
  const parsed = definitionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Achievement definition is invalid.' } });
  try {
    const [item] = await Achievement.create([{ ...parsed.data, rule: parsed.data.rule }]);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'achievement.create', target: parsed.data.achievementId, after: { name: item?.name, rule: item?.rule, active: item?.active }, requestId: req.get('x-request-id') || '' });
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
