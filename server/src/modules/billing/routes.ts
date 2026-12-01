import { createHmac } from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { CoinTransaction, Wallet } from '../../database/models/Economy.js';
import { Entitlement, Purchase } from '../../database/models/Operations.js';
import { requirePlayer } from '../../middleware/player.js';
import { acknowledgeProductPurchase, billingConfigured, COIN_PRODUCTS, consumeProductPurchase, REMOVE_ADS_PRODUCT_ID, verifyProductPurchase } from './google-play.js';

export const billingRouter = Router();
billingRouter.post('/billing/verify', requirePlayer, async (req, res) => {
  const parsed = z.object({ productId: z.string().min(1).max(100), purchaseToken: z.string().min(16).max(4096) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Purchase details are invalid.' } });
  const { productId, purchaseToken } = parsed.data;
  const coins = COIN_PRODUCTS[productId];
  if (!coins && productId !== REMOVE_ADS_PRODUCT_ID) return res.status(400).json({ error: { code: 'PRODUCT_UNSUPPORTED', message: 'This Play product is not configured.' } });
  if (!await billingConfigured()) return res.status(503).json({ error: { code: 'BILLING_UNCONFIGURED', message: 'Google Play purchase verification is not configured.' } });
  const tokenHash = createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(purchaseToken).digest('hex');
  const prior = await Purchase.findOne({ tokenHash }).select('+tokenHash');
  if (prior) {
    if (String(prior.playerId) !== req.player!.id || prior.productId !== productId) return res.status(409).json({ error: { code: 'PURCHASE_ALREADY_CLAIMED', message: 'Purchase is associated with another player.' } });
    if (prior.state === 'refunded' || prior.state === 'revoked') return res.status(409).json({ error: { code: 'PURCHASE_REVOKED', message: 'This purchase is no longer active.' } });
    return res.json({ data: { verified: true, duplicate: true, coinsGranted: prior.coinsGranted, entitlement: prior.entitlement || null } });
  }
  try {
    const verified = await verifyProductPurchase(productId, purchaseToken);
    const session = await mongoose.startSession();
    let purchaseId = '';
    try {
      await session.withTransaction(async () => {
        if (await Purchase.exists({ tokenHash }).session(session)) throw Object.assign(new Error('Purchase was already claimed.'), { status: 409, code: 'PURCHASE_ALREADY_CLAIMED' });
        const [purchase] = await Purchase.create([{ playerId: req.player!.id, productId, tokenHash, verifiedAt: new Date(), state: coins ? 'consume_pending' : 'verified', coinsGranted: coins ?? 0, entitlement: productId === REMOVE_ADS_PRODUCT_ID ? 'remove_ads' : '', orderId: verified.orderId || '' }], { session });
        if (!purchase) throw new Error('Unable to save verified purchase.');
        purchaseId = String(purchase._id);
        if (coins) {
          const wallet = await Wallet.findOneAndUpdate({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id, balance: 0 } }, { upsert: true, new: true, session });
          const previousBalance = wallet.balance; wallet.balance += coins; wallet.updatedAt = new Date(); await wallet.save({ session });
          await CoinTransaction.create([{ playerId: req.player!.id, type: 'purchase', amount: coins, previousBalance, updatedBalance: wallet.balance, source: 'google_play', referenceId: purchaseId, idempotencyKey: `play:${tokenHash}` }], { session });
        } else {
          await Entitlement.create([{ playerId: req.player!.id, entitlement: 'remove_ads', purchaseId: purchase._id, active: true }], { session });
        }
      });
    } finally { await session.endSession(); }
    if (coins) {
      try { await consumeProductPurchase(productId, purchaseToken); await Purchase.updateOne({ _id: purchaseId }, { $set: { state: 'verified' } }); }
      catch { /* The verified reward is durable; consumption reconciliation is required before another purchase. */ }
    } else await acknowledgeProductPurchase(productId, purchaseToken);
    res.json({ data: { verified: true, duplicate: false, coinsGranted: coins ?? 0, entitlement: productId === REMOVE_ADS_PRODUCT_ID ? 'remove_ads' : null } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string };
    res.status(e.status || 503).json({ error: { code: e.code || 'PURCHASE_VERIFICATION_UNAVAILABLE', message: e.message || 'Purchase could not be verified.' } });
  }
});

billingRouter.get('/billing/restore', requirePlayer, async (req, res) => {
  const entitlements = await Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement grantedAt').lean();
  res.json({ data: { entitlements } });
});
