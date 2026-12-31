import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { CoinPackage, CoinTransaction, Inventory, Wallet } from '../../database/models/Economy.js';
import { Cosmetic } from '../../database/models/Content.js';
import { Player } from '../../database/models/Player.js';
import { ArrowsAudit } from '../../database/models/Operations.js';
import { requirePlayer } from '../../middleware/player.js';
import { applyWalletDelta } from './wallet-ledger.js';

export const economyRouter = Router();
economyRouter.get('/wallet', requirePlayer, async (req, res) => {
  const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance debtBalance revision updatedAt').lean();
  res.json({ data: { balance: wallet?.balance ?? 0, debtBalance: wallet?.debtBalance ?? 0, revision: wallet?.revision ?? 0, authority: 'server', legacyBalanceImported: false, updatedAt: wallet?.updatedAt ?? null } });
});

economyRouter.get('/coin-packages', async (_req, res) => {
  const items = await CoinPackage.find({ enabled: true }).select('productId coins bonusCoins description version displayOrder').sort({ displayOrder: 1, coins: 1 }).lean();
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.json({ data: { items } });
});

const purchaseSchema = z.object({ cosmeticId: z.string().regex(/^[a-z0-9_-]+$/), idempotencyKey: z.string().min(16).max(100) }).strict();
economyRouter.post('/shop/purchase', requirePlayer, async (req, res) => {
  const input = purchaseSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Purchase request is invalid.' } });
  const cosmetic = await Cosmetic.findOne({ cosmeticId: input.data.cosmeticId, available: true }).lean();
  if (!cosmetic) return res.status(404).json({ error: { code: 'ITEM_UNAVAILABLE', message: 'This cosmetic is not available.' } });
  const session = await mongoose.startSession();
  try {
    let result: { balance: number; revision: number } | undefined;
    await session.withTransaction(async () => {
      const prior = await CoinTransaction.findOne({ idempotencyKey: input.data.idempotencyKey }).session(session);
      if (prior) {
        if (String(prior.playerId) !== req.player!.id || prior.source !== `cosmetic:${cosmetic.cosmeticId}`) throw Object.assign(new Error('Idempotency key already used.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' });
        const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).select('balance revision').lean();
        result = { balance: wallet?.balance ?? prior.updatedBalance, revision: wallet?.revision ?? 0 };
        return;
      }
      const alreadyOwned = await Inventory.exists({ playerId: req.player!.id, cosmeticId: cosmetic.cosmeticId }).session(session);
      if (alreadyOwned) throw Object.assign(new Error('Cosmetic is already owned.'), { status: 409, code: 'ALREADY_OWNED' });
      const walletChange = await applyWalletDelta({ playerId: req.player!.id, amount: -cosmetic.coinPrice, type: 'spend', source: `cosmetic:${cosmetic.cosmeticId}`, referenceId: cosmetic.cosmeticId, idempotencyKey: input.data.idempotencyKey, session });
      await Inventory.create([{ playerId: req.player!.id, cosmeticId: cosmetic.cosmeticId, source: 'coin_purchase' }], { session });
      result = { balance: walletChange.balance, revision: walletChange.revision };
    });
    res.json({ data: { purchased: true, ...result } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string | number };
    res.status(e.status || (e.code === 11000 ? 409 : 503)).json({ error: { code: e.code === 11000 ? 'DUPLICATE_REQUEST' : e.code || 'ECONOMY_UNAVAILABLE', message: e.message || 'Purchase could not be completed.' } });
  } finally { await session.endSession(); }
});

const spendSchema = z.object({ operation: z.enum(['hint_single', 'hint_pack', 'heart_refill']), idempotencyKey: z.string().min(16).max(100) }).strict();
const spendOperations = {
  hint_single: { cost: 20, quantity: 1 },
  hint_pack: { cost: 50, quantity: 3 },
  heart_refill: { cost: 20, quantity: 0 },
} as const;
economyRouter.post('/wallet/spend', requirePlayer, async (req, res) => {
  const parsed = spendSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Coin spending request is invalid.' } });
  const operation = parsed.data.operation;
  const { cost, quantity } = spendOperations[operation];
  const session = await mongoose.startSession();
  try {
    let balance = 0;
    let revision = 0;
    let duplicate = false;
    await session.withTransaction(async () => {
      const walletChange = await applyWalletDelta({ playerId: req.player!.id, amount: -cost, type: 'spend', source: `spend:${operation}`, referenceId: operation, idempotencyKey: `spend:${req.player!.id}:${parsed.data.idempotencyKey}`, session });
      balance = walletChange.balance;
      revision = walletChange.revision;
      duplicate = walletChange.duplicate;
      if (quantity > 0 && !duplicate) {
        await (await import('../../database/models/Player.js')).PlayerProgress.updateOne({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id }, $inc: { hints: quantity }, $set: { syncedAt: new Date() } }, { upsert: true, session });
      }
    });
    res.json({ data: { balance, revision, amount: cost, quantity, duplicate, authority: 'server' } });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: number | string };
    const status = issue.status ?? (issue.code === 11000 ? 409 : 503);
    res.status(status).json({ error: { code: typeof issue.code === 'string' ? issue.code : status === 409 ? 'WALLET_CONFLICT' : 'ECONOMY_UNAVAILABLE', message: issue.message || 'Coins could not be spent.' } });
  } finally { await session.endSession(); }
});

const grantSchema = z.object({ playerId: z.string().min(1), amount: z.number().int().refine((amount) => amount !== 0 && Math.abs(amount) <= 1_000_000), reason: z.string().trim().min(8).max(500), idempotencyKey: z.string().min(16).max(100) }).strict();
export const adminEconomyRouter = Router();
adminEconomyRouter.get('/transactions', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const sortBy: Record<string, 1 | -1> = sort === 'az' ? { playerId: 1, _id: 1 } : sort === 'za' ? { playerId: -1, _id: -1 } : sort === 'oldest' ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };
  const [items, total] = await Promise.all([CoinTransaction.find().sort(sortBy).skip((page - 1) * limit).limit(limit).lean(), CoinTransaction.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});

adminEconomyRouter.get('/coin-packages', async (_req, res) => {
  const items = await CoinPackage.find().sort({ displayOrder: 1, coins: 1 }).lean();
  res.json({ data: { items } });
});

adminEconomyRouter.patch('/coin-packages/:productId', async (req, res) => {
  const parsed = z.object({ coins: z.number().int().min(1).max(1_000_000_000).optional(), bonusCoins: z.number().int().min(0).max(1_000_000_000).optional(), description: z.string().max(500).optional(), enabled: z.boolean().optional(), displayOrder: z.number().int().min(0).max(100_000).optional(), reason: z.string().trim().min(8).max(500) }).strict().refine((value) => value.coins !== undefined || value.bonusCoins !== undefined || value.description !== undefined || value.enabled !== undefined || value.displayOrder !== undefined).refine((value) => (value.coins ?? 0) + (value.bonusCoins ?? 0) <= 1_000_000_000, { path: ['bonusCoins'], message: 'Combined coin package value exceeds the allowed limit.' }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a package value and an eight character reason.' } });
  const { reason, ...changes } = parsed.data;
  const before = await CoinPackage.findOne({ productId: req.params.productId }).lean();
  if (!before) return res.status(404).json({ error: { code: 'COIN_PACKAGE_NOT_FOUND', message: 'Coin package was not found.' } });
  if ((changes.coins ?? before.coins) + (changes.bonusCoins ?? before.bonusCoins ?? 0) > 1_000_000_000) return res.status(400).json({ error: { code: 'COIN_PACKAGE_LIMIT', message: 'Combined coin package value exceeds the allowed limit.' } });
  const updated = await CoinPackage.findOneAndUpdate({ productId: req.params.productId }, { $set: { ...changes, updatedBy: req.serviceAdmin!.id }, $inc: { version: 1 } }, { new: true, runValidators: true }).lean();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'coin_package.update', target: req.params.productId, reason, before: { coins: before.coins, bonusCoins: before.bonusCoins, description: before.description, enabled: before.enabled, displayOrder: before.displayOrder, version: before.version }, after: { coins: updated?.coins, bonusCoins: updated?.bonusCoins, description: updated?.description, enabled: updated?.enabled, displayOrder: updated?.displayOrder, version: updated?.version }, requestId: req.get('x-request-id') || '' });
  res.json({ data: updated });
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
      if (prior) { if (String(prior.playerId) !== String(player._id) || prior.source !== 'admin_adjustment' || (prior.grossAmount ?? prior.amount) !== parsed.data.amount) throw Object.assign(new Error('Idempotency key already used.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' }); transactionId = String(prior._id); return; }
      const change = await applyWalletDelta({ playerId: player._id, amount: parsed.data.amount, type: 'adjustment', source: 'admin_adjustment', idempotencyKey: parsed.data.idempotencyKey, adminId: req.serviceAdmin!.id, reason: parsed.data.reason, session });
      transactionId = change.transactionId;
      await ArrowsAudit.create([{ adminId: req.serviceAdmin!.id, action: 'wallet.adjust', target: player.publicId, reason: parsed.data.reason, before: { balance: change.previousBalance }, after: { amount: parsed.data.amount, balance: change.balance }, requestId: req.get('x-request-id') || '' }], { session });
    });
    const wallet = await Wallet.findOne({ playerId: player._id }).lean();
    res.status(201).json({ data: { transactionId, balance: wallet?.balance } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string | number };
    res.status(e.status || (e.code === 11000 ? 409 : 503)).json({ error: { code: e.code === 11000 ? 'DUPLICATE_REQUEST' : e.code || 'ECONOMY_UNAVAILABLE', message: e.message || 'Adjustment failed.' } });
  } finally { await session.endSession(); }
});
