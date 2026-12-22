import { Router } from 'express';
import { RecordSession } from '../database/record-store.js';
import { z } from 'zod';
import { Cosmetic, GameConfig, Giveaway, GiveawayParticipant } from '../database/models/Content.js';
import { Inventory, Wallet } from '../database/models/Economy.js';
import { ArrowsAudit, VerifiedProgress } from '../database/models/Operations.js';
import { requirePlayer } from '../middleware/player.js';
import { applyWalletDelta } from './economy/wallet-ledger.js';
import { drawEndedGiveaway } from './giveaway-service.js';

const giveawaySchema = z.object({
  giveawayId: z.string().regex(/^[a-z0-9_-]{1,80}$/), title: z.string().trim().min(1).max(120),
  rewardType: z.enum(['coins', 'cosmetic']), rewardAmount: z.number().int().min(0).max(1_000_000_000),
  cosmeticId: z.string().regex(/^[a-z0-9_-]{0,80}$/), startsAt: z.string().datetime(), endsAt: z.string().datetime(),
  maxWinners: z.number().int().min(1).max(1000), maxEntries: z.number().int().min(1).max(10_000).default(10_000), minimumVerifiedLevel: z.number().int().min(1).max(2_001).default(1), status: z.enum(['draft', 'scheduled', 'active', 'closed']),
  reason: z.string().trim().min(8).max(500),
}).strict().refine((item) => new Date(item.endsAt) > new Date(item.startsAt) && item.maxWinners <= item.maxEntries && (item.rewardType === 'coins' ? item.rewardAmount > 0 && !item.cosmeticId : item.rewardAmount === 0 && Boolean(item.cosmeticId)));

export const giveawayRouter = Router();
giveawayRouter.get('/giveaways', async (_req, res) => {
  const config = await GameConfig.findOne({ key: 'active' }).select('values.giveawayAvailable').lean();
  const enabled = Boolean((config?.values as { giveawayAvailable?: unknown } | undefined)?.giveawayAvailable);
  if (!enabled) return res.json({ data: { items: [] } });
  const now = new Date();
  const items = await Giveaway.find({ status: 'active', startsAt: { $lte: now }, endsAt: { $gt: now } }).select('-__v').sort({ endsAt: 1 }).limit(100).lean();
  res.setHeader('Cache-Control', 'public, max-age=30');
  res.json({ data: { items } });
});

giveawayRouter.get('/giveaways/me', requirePlayer, async (req, res) => {
  const entries = await GiveawayParticipant.find({ playerId: req.player!.id }).sort({ joinedAt: -1 }).limit(100).lean();
  const ids = [...new Set(entries.map((entry) => entry.giveawayId))];
  const giveaways = await Giveaway.find({ giveawayId: { $in: ids } }).select('giveawayId title rewardType rewardAmount cosmeticId startsAt endsAt status maxWinners maxEntries entryCount minimumVerifiedLevel').lean();
  const byId = new Map(giveaways.map((item) => [item.giveawayId, item]));
  res.json({ data: { items: entries.map((entry) => ({ giveaway: byId.get(entry.giveawayId) ?? null, joinedAt: entry.joinedAt, selected: entry.selected, claimedAt: entry.claimedAt ?? null, canClaim: entry.selected && !entry.claimedAt })) } });
});

giveawayRouter.post('/giveaways/:giveawayId/join', requirePlayer, async (req, res) => {
  const config = await GameConfig.findOne({ key: 'active' }).select('values.giveawayAvailable').lean();
  const enabled = Boolean((config?.values as { giveawayAvailable?: unknown } | undefined)?.giveawayAvailable);
  if (!enabled) return res.status(404).json({ error: { code: 'GIVEAWAY_UNAVAILABLE', message: 'This giveaway is not available.' } });
  const session = new RecordSession();
  let duplicate = false;
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const giveaway = await Giveaway.findOne({ giveawayId: req.params.giveawayId, status: 'active', startsAt: { $lte: now }, endsAt: { $gt: now } }).session(session);
      if (!giveaway) throw Object.assign(new Error('This giveaway is not available.'), { status: 404, code: 'GIVEAWAY_UNAVAILABLE' });
      const progress = await VerifiedProgress.findOne({ playerId: req.player!.id }).select('campaignUnlockedLevel').session(session).lean();
      if ((progress?.campaignUnlockedLevel ?? 1) < giveaway.minimumVerifiedLevel) throw Object.assign(new Error('Complete more verified campaign levels to enter.'), { status: 403, code: 'GIVEAWAY_NOT_ELIGIBLE' });
      if (await GiveawayParticipant.exists({ giveawayId: giveaway.giveawayId, playerId: req.player!.id }).session(session)) { duplicate = true; return; }
      const capacity = await Giveaway.updateOne({ _id: giveaway._id, status: 'active', $expr: { $lt: [{ $ifNull: ['$entryCount', 0] }, { $ifNull: ['$maxEntries', 10_000] }] } }, { $inc: { entryCount: 1 } }, { session });
      if (capacity.modifiedCount !== 1) throw Object.assign(new Error('This giveaway has reached its entry limit.'), { status: 409, code: 'GIVEAWAY_FULL' });
      await GiveawayParticipant.create([{ giveawayId: giveaway.giveawayId, playerId: req.player!.id }], { session });
    });
    return res.status(duplicate ? 200 : 201).json({ data: { joined: true, duplicate, giveawayId: req.params.giveawayId } });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return res.json({ data: { joined: true, duplicate: true, giveawayId: req.params.giveawayId } });
    const issue = error as Error & { status?: number; code?: string };
    return res.status(issue.status ?? 503).json({ error: { code: issue.code ?? 'GIVEAWAY_JOIN_FAILED', message: issue.status ? issue.message : 'Giveaway entry could not be saved.' } });
  } finally { await session.endSession(); }
});

giveawayRouter.post('/giveaways/:giveawayId/claim', requirePlayer, async (req, res) => {
  const session = new RecordSession();
  let result: { claimed: boolean; duplicate: boolean; balance: number; revision: number } | undefined;
  try {
    await session.withTransaction(async () => {
      const giveaway = await Giveaway.findOne({ giveawayId: req.params.giveawayId, status: 'closed' }).session(session).lean();
      const participant = await GiveawayParticipant.findOne({ giveawayId: req.params.giveawayId, playerId: req.player!.id, selected: true }).session(session);
      if (!giveaway || !participant) throw Object.assign(new Error('No claimable giveaway prize was found.'), { status: 404, code: 'GIVEAWAY_PRIZE_NOT_FOUND' });
      const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).lean();
      if (participant.claimedAt) { result = { claimed: true, duplicate: true, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 }; return; }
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
      result = { claimed: true, duplicate: false, balance: latestWallet?.balance ?? 0, revision: latestWallet?.revision ?? 0 };
    });
    return res.json({ data: result });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: string | number };
    return res.status(issue.status ?? (issue.code === 11000 ? 409 : 503)).json({ error: { code: typeof issue.code === 'string' ? issue.code : 'GIVEAWAY_CLAIM_FAILED', message: issue.status ? issue.message : 'Prize could not be claimed.' } });
  } finally { await session.endSession(); }
});

export const adminGiveawayRouter = Router();
adminGiveawayRouter.get('/giveaways', async (_req, res) => {
  const page = Math.max(1, Number(_req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(_req.query.limit) || 25));
  const [items, total] = await Promise.all([Giveaway.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Giveaway.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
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
  const parsed = z.object({ title: z.string().trim().min(1).max(120).optional(), rewardAmount: z.number().int().min(0).max(1_000_000_000).optional(), cosmeticId: z.string().regex(/^[a-z0-9_-]{0,80}$/).optional(), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional(), maxWinners: z.number().int().min(1).max(1000).optional(), maxEntries: z.number().int().min(1).max(10_000).optional(), minimumVerifiedLevel: z.number().int().min(1).max(2_001).optional(), status: z.enum(['draft', 'scheduled', 'active', 'cancelled']).optional(), reason: z.string().trim().min(8).max(500) }).strict().refine((value) => Object.keys(value).some((key) => key !== 'reason')).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Giveaway update is invalid.' } });
  const before = await Giveaway.findOne({ giveawayId: req.params.giveawayId }).lean();
  if (!before) return res.status(404).json({ error: { code: 'GIVEAWAY_NOT_FOUND', message: 'Giveaway was not found.' } });
  if (before.status === 'closed' || before.status === 'cancelled') return res.status(409).json({ error: { code: 'GIVEAWAY_CLOSED', message: 'A closed or cancelled giveaway cannot be changed.' } });
  const { reason, ...change } = parsed.data;
  if ((before.entryCount ?? 0) > 0 && Object.keys(change).some((key) => key !== 'title')) return res.status(409).json({ error: { code: 'GIVEAWAY_LOCKED', message: 'Giveaway rules cannot change after entries are accepted.' } });
  if (change.status === 'cancelled' && (before.entryCount ?? 0) > 0) return res.status(409).json({ error: { code: 'GIVEAWAY_HAS_ENTRIES', message: 'A giveaway with participant entries cannot be cancelled.' } });
  const startsAt = change.startsAt ? new Date(change.startsAt) : before.startsAt;
  const endsAt = change.endsAt ? new Date(change.endsAt) : before.endsAt;
  if (endsAt <= startsAt) return res.status(400).json({ error: { code: 'GIVEAWAY_DATES_INVALID', message: 'Giveaway end must be after its start.' } });
  if ((change.maxWinners ?? before.maxWinners) > (change.maxEntries ?? before.maxEntries ?? 10_000)) return res.status(400).json({ error: { code: 'GIVEAWAY_CAPACITY_INVALID', message: 'Winner count cannot exceed the maximum number of entries.' } });
  if (change.cosmeticId && !await Cosmetic.exists({ cosmeticId: change.cosmeticId })) return res.status(404).json({ error: { code: 'COSMETIC_NOT_FOUND', message: 'Prize cosmetic was not found.' } });
  const set = { ...change, ...(change.startsAt ? { startsAt } : {}), ...(change.endsAt ? { endsAt } : {}) };
  const item = await Giveaway.findOneAndUpdate({ giveawayId: req.params.giveawayId }, { $set: set }, { new: true, runValidators: true }).lean();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'giveaway.update', target: req.params.giveawayId, reason, before: { title: before.title, status: before.status, startsAt: before.startsAt, endsAt: before.endsAt }, after: { title: item?.title, status: item?.status, startsAt: item?.startsAt, endsAt: item?.endsAt }, requestId: req.get('x-request-id') || '' });
  res.json({ data: item });
});

adminGiveawayRouter.post('/giveaways/:giveawayId/draw', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a reason of at least eight characters.' } });
  try {
    const result = await drawEndedGiveaway(req.params.giveawayId, req.serviceAdmin!.id, parsed.data.reason);
    return res.json({ data: { ...result, winnerCount: result.winners.length } });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: string };
    return res.status(issue.status ?? 503).json({ error: { code: issue.code ?? 'GIVEAWAY_DRAW_FAILED', message: issue.status ? issue.message : 'Winners could not be selected.' } });
  }
});

adminGiveawayRouter.get('/giveaways/:giveawayId/participants', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const filter = { giveawayId: req.params.giveawayId };
  const [items, total] = await Promise.all([GiveawayParticipant.find(filter).select('playerId joinedAt selected claimedAt').sort({ joinedAt: 1 }).skip((page - 1) * limit).limit(limit).lean(), GiveawayParticipant.countDocuments(filter)]);
  res.json({ data: { items, page, limit, total } });
});
