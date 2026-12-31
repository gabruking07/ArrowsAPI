import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Redemption, RedeemCode } from '../../database/models/Content.js';
import { Inventory } from '../../database/models/Economy.js';
import { Player } from '../../database/models/Player.js';
import { ArrowsAudit, VerifiedProgress } from '../../database/models/Operations.js';
import { Cosmetic } from '../../database/models/Content.js';
import { requirePlayer } from '../../middleware/player.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';

export const redeemRouter = Router();
redeemRouter.post('/redeem', requirePlayer, async (req, res) => {
  const parsed = z.object({ code: z.string().trim().min(3).max(64).transform((value) => value.toUpperCase()) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid code.' } });
  const now = new Date();
  const session = await mongoose.startSession();
  try {
    let reward: { type: string; amount: number; cosmeticId?: string; balance?: number; revision?: number } | undefined;
    await session.withTransaction(async () => {
      const code = await RedeemCode.findOne({ code: parsed.data.code, enabled: true, startsAt: { $lte: now }, $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }], $expr: { $lt: ['$redeemedCount', '$maxRedemptions'] } }).session(session);
      if (!code) throw Object.assign(new Error('Code is invalid, expired, or fully redeemed.'), { status: 404, code: 'CODE_UNAVAILABLE' });
      const player = await Player.findById(req.player!.id).session(session);
      const progress = await VerifiedProgress.findOne({ playerId: req.player!.id }).session(session).lean();
      if (!player || (progress?.campaignUnlockedLevel ?? 1) < code.minLevel) throw Object.assign(new Error('Player does not meet this code’s eligibility rules.'), { status: 403, code: 'NOT_ELIGIBLE' });
      const existing = await Redemption.exists({ codeId: code._id, playerId: player._id }).session(session);
      if (existing) throw Object.assign(new Error('This code has already been redeemed.'), { status: 409, code: 'ALREADY_REDEEMED' });
      if (code.rewardType === 'cosmetic') {
        const cosmetic = await Cosmetic.findOne({ cosmeticId: code.cosmeticId }).session(session);
        if (!cosmetic) throw Object.assign(new Error('The code reward is unavailable.'), { status: 409, code: 'REWARD_UNAVAILABLE' });
        await Inventory.create([{ playerId: player._id, cosmeticId: code.cosmeticId, source: `redeem:${code.code}` }], { session });
        reward = { type: 'cosmetic', amount: 0, cosmeticId: code.cosmeticId };
      } else {
        const walletChange = await applyWalletDelta({ playerId: player._id, amount: code.rewardAmount, type: 'reward', source: 'redeem_code', referenceId: String(code._id), idempotencyKey: `redeem:${code._id}:${player._id}`, session });
        reward = { type: 'coins', amount: code.rewardAmount, balance: walletChange.balance, revision: walletChange.revision };
      }
      const claimed = await RedeemCode.updateOne({ _id: code._id, redeemedCount: { $lt: code.maxRedemptions } }, { $inc: { redeemedCount: 1 } }, { session });
      if (claimed.modifiedCount !== 1) throw Object.assign(new Error('Code redemption limit was reached.'), { status: 409, code: 'CODE_EXHAUSTED' });
      await Redemption.create([{ codeId: code._id, playerId: player._id, rewardType: code.rewardType, rewardAmount: code.rewardAmount, cosmeticId: code.cosmeticId }], { session });
    });
    res.json({ data: { redeemed: true, reward } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string | number };
    res.status(e.status || (e.code === 11000 ? 409 : 503)).json({ error: { code: e.code === 11000 ? 'ALREADY_REDEEMED' : e.code || 'REDEMPTION_UNAVAILABLE', message: e.message || 'Code could not be redeemed.' } });
  } finally { await session.endSession(); }
});

  const codeSchema = z.object({ code: z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9_-]+$/).optional(), campaign: z.string().trim().min(2).max(100), description: z.string().max(500).default(''), rewardType: z.enum(['coins','cosmetic']), rewardAmount: z.number().int().min(0).max(1_000_000).default(0), cosmeticId: z.string().max(80).default(''), maxRedemptions: z.number().int().min(1).max(1_000_000), startsAt: z.string().datetime().optional(), expiresAt: z.string().datetime().optional(), minLevel: z.number().int().min(1).max(100_000).default(1), enabled: z.boolean().default(false), reason: z.string().trim().min(8).max(500) }).strict().superRefine((v, ctx) => {
  if (v.rewardType === 'coins' && v.rewardAmount < 1) ctx.addIssue({ code: 'custom', message: 'Coin rewards must be greater than zero.', path: ['rewardAmount'] });
  if (v.rewardType === 'cosmetic' && !v.cosmeticId) ctx.addIssue({ code: 'custom', message: 'Select a cosmetic reward.', path: ['cosmeticId'] });
});

export const adminRedeemRouter = Router();
adminRedeemRouter.get('/redeem-codes', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const sortBy: Record<string, 1 | -1> = sort === 'az' ? { code: 1, _id: 1 } : sort === 'za' ? { code: -1, _id: -1 } : sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
  const [items, total] = await Promise.all([RedeemCode.find().sort(sortBy).skip((page - 1) * limit).limit(limit).lean(), RedeemCode.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});
adminRedeemRouter.post('/redeem-codes', async (req, res) => {
  const parsed = codeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const { reason, ...input } = parsed.data;
  const code = input.code?.toUpperCase() || randomBytes(9).toString('base64url').toUpperCase();
  const item = await RedeemCode.create({ ...input, code, startsAt: input.startsAt ? new Date(input.startsAt) : new Date(), expiresAt: input.expiresAt ? new Date(input.expiresAt) : undefined });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'redeem_code.create', target: item.code, reason, after: { campaign: item.campaign, description: item.description, rewardType: item.rewardType, rewardAmount: item.rewardAmount, cosmeticId: item.cosmeticId, maxRedemptions: item.maxRedemptions, minLevel: item.minLevel, startsAt: item.startsAt, expiresAt: item.expiresAt, enabled: item.enabled }, requestId: req.get('x-request-id') || '' });
  res.status(201).json({ data: { item } });
});
adminRedeemRouter.patch('/redeem-codes/:id', async (req, res) => {
  const parsed = z.object({ enabled: z.boolean(), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide enabled as a boolean.' } });
  const before = await RedeemCode.findById(req.params.id).lean();
  if (!before) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Code was not found.' } });
  const item = await RedeemCode.findByIdAndUpdate(req.params.id, { $set: { enabled: parsed.data.enabled } }, { new: true });
  if (!item) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Code was not found.' } });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'redeem_code.toggle', target: item.code, reason: parsed.data.reason, before: { enabled: before.enabled }, after: { enabled: item.enabled }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { item } });
});
