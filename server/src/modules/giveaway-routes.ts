import { randomInt } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Cosmetic, GameConfig, Giveaway, GiveawayParticipant } from '../database/models/Content.js';
import { Inventory, Wallet } from '../database/models/Economy.js';
import { ArrowsAudit } from '../database/models/Operations.js';
import { requirePlayer } from '../middleware/player.js';
import { applyWalletDelta } from './economy/wallet-ledger.js';

const giveawaySchema = z.object({
  giveawayId: z.string().regex(/^[a-z0-9_-]{1,80}$/), title: z.string().trim().min(1).max(120),
  rewardType: z.enum(['coins', 'cosmetic']), rewardAmount: z.number().int().min(0).max(1_000_000_000),
  cosmeticId: z.string().regex(/^[a-z0-9_-]{0,80}$/), startsAt: z.string().datetime(), endsAt: z.string().datetime(),
  maxWinners: z.number().int().min(1).max(1000), status: z.enum(['draft', 'scheduled', 'active', 'closed']),
  reason: z.string().trim().min(8).max(500),
}).strict().refine((item) => new Date(item.endsAt) > new Date(item.startsAt) && (item.rewardType === 'coins' ? item.rewardAmount > 0 && !item.cosmeticId : item.rewardAmount === 0 && Boolean(item.cosmeticId)));

export const giveawayRouter = Router();
giveawayRouter.get('/giveaways', async (_req, res) => {
  const now = new Date();
  await Giveaway.updateMany({ status: 'scheduled', startsAt: { $lte: now } }, { $set: { status: 'active' } });
  const items = await Giveaway.find({ status: 'active', startsAt: { $lte: now }, endsAt: { $gt: now } }).select('-__v').sort({ endsAt: 1 }).lean();
  res.setHeader('Cache-Control', 'public, max-age=30');
  res.json({ data: { items } });
});

giveawayRouter.post('/giveaways/:giveawayId/join', requirePlayer, async (req, res) => {
  const config = await GameConfig.findOne({ key: 'active' }).select('values.giveawayAvailable').lean();
  const enabled = Boolean((config?.values as { giveawayAvailable?: unknown } | undefined)?.giveawayAvailable);
  const giveaway = await Giveaway.findOne({ giveawayId: req.params.giveawayId, status: 'active', startsAt: { $lte: new Date() }, endsAt: { $gt: new Date() } }).lean();
  if (!enabled || !giveaway) return res.status(404).json({ error: { code: 'GIVEAWAY_UNAVAILABLE', message: 'This giveaway is not available.' } });
  try {
    await GiveawayParticipant.create({ giveawayId: giveaway.giveawayId, playerId: req.player!.id });
    return res.status(201).json({ data: { joined: true, duplicate: false, giveawayId: giveaway.giveawayId } });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return res.json({ data: { joined: true, duplicate: true, giveawayId: giveaway.giveawayId } });
    throw error;
  }
});

giveawayRouter.post('/giveaways/:giveawayId/claim', requirePlayer, async (req, res) => {
  const session = await mongoose.startSession();
  let result: { claimed: boolean; duplicate: boolean; balance: number } | undefined;
  try {
    await session.withTransaction(async () => {
      const giveaway = await Giveaway.findOne({ giveawayId: req.params.giveawayId, status: 'closed' }).session(session).lean();
      const participant = await GiveawayParticipant.findOne({ giveawayId: req.params.giveawayId, playerId: req.player!.id, selected: true }).session(session);
      if (!giveaway || !participant) throw Object.assign(new Error('No claimable giveaway prize was found.'), { status: 404, code: 'GIVEAWAY_PRIZE_NOT_FOUND' });
      const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).lean();
      if (participant.claimedAt) { result = { claimed: true, duplicate: true, balance: wallet?.balance ?? 0 }; return; }
      if (giveaway.rewardType === 'coins') {
        await applyWalletDelta({ playerId: req.player!.id, amount: giveaway.rewardAmount, type: 'reward', source: 'giveaway', referenceId: giveaway.giveawayId, idempotencyKey: `giveaway:${giveaway.giveawayId}:${req.player!.id}`, session });
      } else {
        const existing = await Inventory.findOne({ playerId: req.player!.id, cosmeticId: giveaway.cosmeticId }).session(session);
        if (existing) { existing.status = 'verified'; existing.source = `giveaway:${giveaway.giveawayId}`; await existing.save({ session }); }
        else await Inventory.create([{ playerId: req.player!.id, cosmeticId: giveaway.cosmeticId, status: 'verified', source: `giveaway:${giveaway.giveawayId}` }], { session });
      }
      participant.claimedAt = new Date();
      await participant.save({ session });
      const latestWallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).lean();
      result = { claimed: true, duplicate: false, balance: latestWallet?.balance ?? 0 };
    });
    return res.json({ data: result });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: string | number };
    return res.status(issue.status ?? (issue.code === 11000 ? 409 : 503)).json({ error: { code: typeof issue.code === 'string' ? issue.code : 'GIVEAWAY_CLAIM_FAILED', message: issue.status ? issue.message : 'Prize could not be claimed.' } });
  } finally { await session.endSession(); }
});

export const adminGiveawayRouter = Router();
adminGiveawayRouter.get('/giveaways', async (_req, res) => {
  const items = await Giveaway.find().sort({ createdAt: -1 }).lean();
  res.json({ data: { items } });
});
adminGiveawayRouter.post('/giveaways', async (req, res) => {
  const parsed = giveawaySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Giveaway details and an eight character reason are required.' } });
  const { reason, ...data } = parsed.data;
  if (parsed.data.rewardType === 'cosmetic' && !await Cosmetic.exists({ cosmeticId: parsed.data.cosmeticId })) return res.status(404).json({ error: { code: 'COSMETIC_NOT_FOUND', message: 'Prize cosmetic was not found.' } });
  try {
    const [item] = await Giveaway.create([{ ...data, startsAt: new Date(data.startsAt), endsAt: new Date(data.endsAt) }]);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'giveaway.create', target: item?.giveawayId ?? parsed.data.giveawayId, reason, after: { status: item?.status, rewardType: item?.rewardType }, requestId: req.get('x-request-id') || '' });
    return res.status(201).json({ data: item });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return res.status(409).json({ error: { code: 'GIVEAWAY_EXISTS', message: 'Giveaway ID already exists.' } });
    throw error;
  }
});

adminGiveawayRouter.patch('/giveaways/:giveawayId', async (req, res) => {
  const parsed = z.object({ title: z.string().trim().min(1).max(120).optional(), rewardAmount: z.number().int().min(0).max(1_000_000_000).optional(), cosmeticId: z.string().regex(/^[a-z0-9_-]{0,80}$/).optional(), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional(), maxWinners: z.number().int().min(1).max(1000).optional(), status: z.enum(['draft', 'scheduled', 'active']).optional(), reason: z.string().trim().min(8).max(500) }).strict().refine((value) => Object.keys(value).some((key) => key !== 'reason')).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Giveaway update is invalid.' } });
  const before = await Giveaway.findOne({ giveawayId: req.params.giveawayId }).lean();
  if (!before) return res.status(404).json({ error: { code: 'GIVEAWAY_NOT_FOUND', message: 'Giveaway was not found.' } });
  if (before.status === 'closed') return res.status(409).json({ error: { code: 'GIVEAWAY_CLOSED', message: 'A closed giveaway cannot be changed.' } });
  const { reason, ...change } = parsed.data;
  if (before.status === 'active' && (change.rewardAmount !== undefined || change.cosmeticId !== undefined)) return res.status(409).json({ error: { code: 'GIVEAWAY_PRIZE_LOCKED', message: 'Prize details cannot change after participation opens.' } });
  const startsAt = change.startsAt ? new Date(change.startsAt) : before.startsAt;
  const endsAt = change.endsAt ? new Date(change.endsAt) : before.endsAt;
  if (endsAt <= startsAt) return res.status(400).json({ error: { code: 'GIVEAWAY_DATES_INVALID', message: 'Giveaway end must be after its start.' } });
  if (change.cosmeticId && !await Cosmetic.exists({ cosmeticId: change.cosmeticId })) return res.status(404).json({ error: { code: 'COSMETIC_NOT_FOUND', message: 'Prize cosmetic was not found.' } });
  const set = { ...change, ...(change.startsAt ? { startsAt } : {}), ...(change.endsAt ? { endsAt } : {}) };
  const item = await Giveaway.findOneAndUpdate({ giveawayId: req.params.giveawayId }, { $set: set }, { new: true, runValidators: true }).lean();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'giveaway.update', target: req.params.giveawayId, reason, before: { title: before.title, status: before.status, startsAt: before.startsAt, endsAt: before.endsAt }, after: { title: item?.title, status: item?.status, startsAt: item?.startsAt, endsAt: item?.endsAt }, requestId: req.get('x-request-id') || '' });
  res.json({ data: item });
});

adminGiveawayRouter.post('/giveaways/:giveawayId/draw', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a reason of at least eight characters.' } });
  const session = await mongoose.startSession();
  let winnerIds: string[] = [];
  try {
    await session.withTransaction(async () => {
      const giveaway = await Giveaway.findOne({ giveawayId: req.params.giveawayId, status: 'active', endsAt: { $lte: new Date() } }).session(session);
      if (!giveaway) throw Object.assign(new Error('Giveaway must be active and ended before drawing winners.'), { status: 409, code: 'GIVEAWAY_NOT_DRAWABLE' });
      const participants = await GiveawayParticipant.find({ giveawayId: giveaway.giveawayId, selected: false }).select('_id playerId').session(session);
      const pool = [...participants];
      const winners = [] as typeof participants;
      const target = Math.min(giveaway.maxWinners, pool.length);
      for (let i = 0; i < target; i += 1) winners.push(pool.splice(randomInt(pool.length), 1)[0]!);
      if (winners.length) await GiveawayParticipant.updateMany({ _id: { $in: winners.map((item) => item._id) } }, { $set: { selected: true } }, { session });
      giveaway.status = 'closed'; giveaway.drawnAt = new Date(); await giveaway.save({ session });
      winnerIds = winners.map((item) => String(item.playerId));
      await ArrowsAudit.create([{ adminId: req.serviceAdmin!.id, action: 'giveaway.draw', target: giveaway.giveawayId, reason: parsed.data.reason, after: { winnerCount: winnerIds.length }, requestId: req.get('x-request-id') || '' }], { session });
    });
    return res.json({ data: { giveawayId: req.params.giveawayId, status: 'closed', winnerCount: winnerIds.length, winners: winnerIds } });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: string };
    return res.status(issue.status ?? 503).json({ error: { code: issue.code ?? 'GIVEAWAY_DRAW_FAILED', message: issue.status ? issue.message : 'Winners could not be selected.' } });
  } finally { await session.endSession(); }
});

adminGiveawayRouter.get('/giveaways/:giveawayId/participants', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const filter = { giveawayId: req.params.giveawayId };
  const [items, total] = await Promise.all([GiveawayParticipant.find(filter).select('playerId joinedAt selected claimedAt').sort({ joinedAt: 1 }).skip((page - 1) * limit).limit(limit).lean(), GiveawayParticipant.countDocuments(filter)]);
  res.json({ data: { items, page, limit, total } });
});
