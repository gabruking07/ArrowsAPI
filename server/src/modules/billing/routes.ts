import { createHmac } from 'node:crypto';
import { Router } from 'express';
import { RecordSession } from '../../database/record-store.js';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { Entitlement, PlayVoidedPurchase, Purchase } from '../../database/models/Operations.js';
import { CoinPackage, Wallet } from '../../database/models/Economy.js';
import { requirePlayer } from '../../middleware/player.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';
import { billingConfigured, COIN_PRODUCTS, obfuscatedPlayAccountId, REMOVE_ADS_PRODUCT_ID, verifyProductPurchase } from './google-play.js';
import { enqueuePlayBillingJob } from './jobs.js';

export const billingRouter = Router();
billingRouter.get('/billing/status', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const purchasesEnabled = env.ARROWS_PAID_PURCHASES_ENABLED && await billingConfigured();
  res.json({ data: { purchasesEnabled } });
});

billingRouter.post('/billing/verify', requirePlayer, async (req, res) => {
  const parsed = z.object({ productId: z.string().min(1).max(100), purchaseToken: z.string().min(16).max(4096) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Purchase details are invalid.' } });
  const { productId, purchaseToken } = parsed.data;
  const tokenHash = createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(purchaseToken).digest('hex');
  if (await PlayVoidedPurchase.exists({ tokenHash })) return res.status(409).json({ error: { code: 'PURCHASE_REVOKED', message: 'Google Play reported this purchase as voided.' } });
  const prior = await Purchase.findOne({ tokenHash }).select('+tokenHash');
  if (prior) {
    if (String(prior.playerId) !== req.player!.id || prior.productId !== productId) return res.status(409).json({ error: { code: 'PURCHASE_ALREADY_CLAIMED', message: 'Purchase is associated with another player.' } });
    if (prior.state === 'refunded' || prior.state === 'revoked') return res.status(409).json({ error: { code: 'PURCHASE_REVOKED', message: 'This purchase is no longer active.' } });
    if (prior.state === 'consume_pending' || prior.state === 'acknowledge_pending') {
      await enqueuePlayBillingJob({ type: prior.entitlement ? 'acknowledge' : 'consume', purchaseId: prior._id, productId, tokenHash, purchaseToken });
    }
    const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance revision').lean();
    return res.json({ data: { verified: true, duplicate: true, coinsGranted: prior.coinsGranted, entitlement: prior.entitlement || null, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 } });
  }
  const configuredPackage = await CoinPackage.findOne({ productId }).lean();
  const packageBaseCoins = configuredPackage ? (configuredPackage.enabled ? configuredPackage.coins : undefined) : COIN_PRODUCTS[productId];
  const packageBonusCoins = configuredPackage?.bonusCoins ?? 0;
  const coins = packageBaseCoins === undefined ? undefined : packageBaseCoins + packageBonusCoins;
  if (coins !== undefined && (!Number.isSafeInteger(coins) || coins > 1_000_000_000)) return res.status(409).json({ error: { code: 'PRODUCT_CONFIGURATION_INVALID', message: 'This coin package cannot be granted safely.' } });
  if (!coins && productId !== REMOVE_ADS_PRODUCT_ID) return res.status(400).json({ error: { code: 'PRODUCT_UNSUPPORTED', message: 'This Play product is not configured.' } });
  if (!await billingConfigured()) return res.status(503).json({ error: { code: 'BILLING_UNCONFIGURED', message: 'Google Play purchase verification is not configured.' } });
  try {
    const verified = await verifyProductPurchase(productId, purchaseToken);
    if (verified.obfuscatedExternalAccountId && verified.obfuscatedExternalAccountId !== obfuscatedPlayAccountId(req.player!.publicId)) {
      return res.status(409).json({ error: { code: 'PURCHASE_ACCOUNT_MISMATCH', message: 'This Google Play purchase is associated with another Arrows account.' } });
    }
    const session = new RecordSession();
    try {
      await session.withTransaction(async () => {
        if (await PlayVoidedPurchase.exists({ tokenHash }).session(session)) throw Object.assign(new Error('Google Play reported this purchase as voided.'), { status: 409, code: 'PURCHASE_REVOKED' });
        if (await Purchase.exists({ tokenHash }).session(session)) throw Object.assign(new Error('Purchase was already claimed.'), { status: 409, code: 'PURCHASE_ALREADY_CLAIMED' });
        const [purchase] = await Purchase.create([{ playerId: req.player!.id, productId, tokenHash, verifiedAt: new Date(), state: coins ? 'consume_pending' : 'acknowledge_pending', coinsGranted: coins ?? 0, packageVersion: configuredPackage?.version ?? 0, packageBaseCoins: packageBaseCoins ?? 0, packageBonusCoins, entitlement: productId === REMOVE_ADS_PRODUCT_ID ? 'remove_ads' : '', orderId: verified.orderId || '' }], { session });
        if (!purchase) throw new Error('Unable to save verified purchase.');
        if (coins) {
          await applyWalletDelta({ playerId: req.player!.id, amount: coins, type: 'purchase', source: 'google_play', referenceId: String(purchase._id), idempotencyKey: `play:${tokenHash}`, session });
        } else {
          await Entitlement.updateOne({ playerId: req.player!.id, entitlement: 'remove_ads' }, { $set: { purchaseId: purchase._id, active: true, grantedAt: new Date() }, $unset: { revokedAt: 1 } }, { upsert: true, session });
        }
        await enqueuePlayBillingJob({ type: coins ? 'consume' : 'acknowledge', purchaseId: purchase._id, productId, tokenHash, purchaseToken, session });
      });
    } finally { await session.endSession(); }
    const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance revision').lean();
    res.json({ data: { verified: true, duplicate: false, coinsGranted: coins ?? 0, entitlement: productId === REMOVE_ADS_PRODUCT_ID ? 'remove_ads' : null, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 } });
  } catch (error) {
    const e = error as Error & { status?: number; code?: string };
    const safeMessage = e.status && e.status < 500 ? e.message : 'Purchase could not be verified right now. Retry shortly.';
    res.status(e.status || 503).json({ error: { code: e.code || 'PURCHASE_VERIFICATION_UNAVAILABLE', message: safeMessage } });
  }
});

billingRouter.get('/billing/restore', requirePlayer, async (req, res) => {
  const entitlements = await Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement grantedAt').lean();
  res.json({ data: { entitlements } });
});
