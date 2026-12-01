import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { CoinTransaction, Inventory, Wallet } from '../../database/models/Economy.js';
import { Cosmetic } from '../../database/models/Content.js';
import { Player } from '../../database/models/Player.js';
import { ArrowsAudit } from '../../database/models/Operations.js';
import { requirePlayer } from '../../middleware/player.js';

export const economyRouter = Router();
economyRouter.get('/wallet', requirePlayer, async (req, res) => {
  const wallet = await Wallet.findOne({ playerId: req.player!.id }).lean();
  res.json({ data: { balance: wallet?.balance ?? 0, authority: 'server', legacyBalanceImported: false } });
});

const purchaseSchema = z.object({ cosmeticId: z.string().regex(/^[a-z0-9_-]+$/), idempotencyKey: z.string().min(16).max(100) }).strict();
economyRouter.post('/shop/purchase', requirePlayer, async (req, res) => {
  const input = purchaseSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Purchase request is invalid.' } });
  const cosmetic = await Cosmetic.findOne({ cosmeticId: input.data.cosmeticId, available: true }).lean();
  if (!cosmetic) return res.status(404).json({ error: { code: 'ITEM_UNAVAILABLE', message: 'This cosmetic is not available.' } });
  const session = await mongoose.startSession();
  try {
    let result: { balance: number } | undefined;
    await session.withTransaction(async () => {
      const prior = await CoinTransaction.findOne({ idempotencyKey: input.data.idempotencyKey }).session(session);
      if (prior) { if (String(prior.playerId) !== req.player!.id || prior.source !== `cosmetic:${cosmetic.cosmeticId}`) throw Object.assign(new Error('Idempotency key already used.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' }); result = { balance: prior.updatedBalance }; return; }
      const alreadyOwned = await Inventory.exists({ playerId: req.player!.id, cosmeticId: cosmetic.cosmeticId }).session(session);
      if (alreadyOwned) throw Object.assign(new Error('Cosmetic is already owned.'), { status: 409, code: 'ALREADY_OWNED' });
      const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session);
      if (!wallet || wallet.balance < cosmetic.coinPrice) throw Object.assign(new Error('Not enough coins.'), { status: 409, code: 'INSUFFICIENT_COINS' });
      const previousBalance = wallet.balance;
      wallet.balance -= cosmetic.coinPrice;
      wallet.updatedAt = new Date();
      await wallet.save({ session });
      await Inventory.create([{ playerId: req.player!.id, cosmeticId: cosmetic.cosmeticId, source: 'coin_purchase' }], { session });
      await CoinTransaction.create([{ playerId: req.player!.id, type: 'spend', amount: -cosmetic.coinPrice, previousBalance, updatedBalance: wallet.balance, source: `cosmetic:${cosmetic.cosmeticId}`, idempotencyKey: input.data.idempotencyKey }], { session });
      result = { balance: wallet.balance };
    });
    res.json({ data: { purchased: true, ...result } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string | number };
    res.status(e.status || (e.code === 11000 ? 409 : 503)).json({ error: { code: e.code === 11000 ? 'DUPLICATE_REQUEST' : e.code || 'ECONOMY_UNAVAILABLE', message: e.message || 'Purchase could not be completed.' } });
  } finally { await session.endSession(); }
});

const grantSchema = z.object({ playerId: z.string().min(1), amount: z.number().int().refine((amount) => amount !== 0 && Math.abs(amount) <= 1_000_000), reason: z.string().trim().min(8).max(500), idempotencyKey: z.string().min(16).max(100) }).strict();
export const adminEconomyRouter = Router();
adminEconomyRouter.get('/transactions', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [items, total] = await Promise.all([CoinTransaction.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), CoinTransaction.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});

adminEconomyRouter.post('/transactions', async (req, res) => {
  const parsed = grantSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const player = await Player.findOne({ publicId: parsed.data.playerId });
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const session = await mongoose.startSession();
  try {
    let transactionId = '';
    await session.withTransaction(async () => {
      const prior = await CoinTransaction.findOne({ idempotencyKey: parsed.data.idempotencyKey }).session(session);
      if (prior) { if (String(prior.playerId) !== String(player._id) || prior.source !== 'admin_adjustment' || prior.amount !== parsed.data.amount) throw Object.assign(new Error('Idempotency key already used.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' }); transactionId = String(prior._id); return; }
      const wallet = await Wallet.findOneAndUpdate({ playerId: player._id }, { $setOnInsert: { playerId: player._id, balance: 0 } }, { upsert: true, new: true, session });
      const previousBalance = wallet.balance;
      if (previousBalance + parsed.data.amount < 0) throw Object.assign(new Error('The deduction exceeds the current coin balance.'), { status: 409, code: 'INSUFFICIENT_COINS' });
      wallet.balance += parsed.data.amount; wallet.updatedAt = new Date(); await wallet.save({ session });
      const [tx] = await CoinTransaction.create([{ playerId: player._id, type: 'adjustment', amount: parsed.data.amount, previousBalance, updatedBalance: wallet.balance, source: 'admin_adjustment', idempotencyKey: parsed.data.idempotencyKey, adminId: req.serviceAdmin!.id, reason: parsed.data.reason }], { session });
      if (!tx) throw new Error('Unable to save the adjustment ledger entry.');
      transactionId = String(tx._id);
      await ArrowsAudit.create([{ adminId: req.serviceAdmin!.id, action: 'wallet.adjust', target: player.publicId, reason: parsed.data.reason, before: { balance: previousBalance }, after: { amount: parsed.data.amount, balance: wallet.balance }, requestId: req.get('x-request-id') || '' }], { session });
    });
    const wallet = await Wallet.findOne({ playerId: player._id }).lean();
    res.status(201).json({ data: { transactionId, balance: wallet?.balance } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string | number };
    res.status(e.status || (e.code === 11000 ? 409 : 503)).json({ error: { code: e.code === 11000 ? 'DUPLICATE_REQUEST' : e.code || 'ECONOMY_UNAVAILABLE', message: e.message || 'Adjustment failed.' } });
  } finally { await session.endSession(); }
});
