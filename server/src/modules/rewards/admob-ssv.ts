import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { RecordSession } from '../../database/record-store.js';
import { z } from 'zod';
import { AdRewardSession } from '../../database/models/Operations.js';
import { GameConfig } from '../../database/models/Content.js';
import { Player } from '../../database/models/Player.js';
import { RewardClaim, Wallet } from '../../database/models/Economy.js';
import { requirePlayer } from '../../middleware/player.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';
import { parseAdmobSignedQuery, verifyAdmobSignature } from './admob-ssv-signature.js';

const verifierKeysUrl = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
type KeyEntry = { keyId: number; pem: string };
let cachedKeys: { keys: Map<number, string>; expiresAt: number } | null = null;

async function getVerifierKeys(): Promise<Map<number, string>> {
  if (cachedKeys && cachedKeys.expiresAt > Date.now()) return cachedKeys.keys;
  const response = await fetch(verifierKeysUrl, { signal: AbortSignal.timeout(5_000), headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error('AdMob verification keys are temporarily unavailable.');
  const payload = await response.json() as { keys?: KeyEntry[] };
  const keys = new Map<number, string>();
  for (const key of payload.keys ?? []) {
    if (Number.isSafeInteger(key.keyId) && key.keyId > 0 && typeof key.pem === 'string' && key.pem.startsWith('-----BEGIN PUBLIC KEY-----')) keys.set(key.keyId, key.pem);
  }
  if (!keys.size) throw new Error('AdMob verification keys were invalid.');
  cachedKeys = { keys, expiresAt: Date.now() + 24 * 60 * 60_000 };
  return keys;
}

async function configuredReward() {
  const config = await GameConfig.findOne({ key: 'active' }).select('values.rewardedAdCoins values.rewardedAdUnitId').lean();
  const values = config?.values as { rewardedAdCoins?: unknown; rewardedAdUnitId?: unknown } | undefined;
  const amount = Number(values?.rewardedAdCoins);
  const adUnitId = typeof values?.rewardedAdUnitId === 'string' ? values.rewardedAdUnitId : '';
  return { amount: Number.isSafeInteger(amount) && amount > 0 && amount <= 10_000 ? amount : 0, adUnitId };
}

export const admobSsvRouter = Router();

admobSsvRouter.post('/session', requirePlayer, async (req, res) => {
  const parsed = z.object({ placement: z.literal('bonus_coins') }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Rewarded ad session is invalid.' } });
  const { amount, adUnitId } = await configuredReward();
  if (!amount || !/^ca-app-pub-\d+\/\d+$/.test(adUnitId)) return res.status(503).json({ error: { code: 'AD_REWARD_UNCONFIGURED', message: 'Server verified ad rewards are not configured.' } });
  const sessionId = randomBytes(24).toString('base64url');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60_000);
  await AdRewardSession.create({ sessionId, playerId: req.player!.id, placement: parsed.data.placement, amount, adUnitId, expiresAt });
  res.status(201).json({ data: { sessionId, customData: sessionId, userId: req.player!.publicId, amount, adUnitId, expiresAt } });
});

admobSsvRouter.get('/sessions/pending', requirePlayer, async (req, res) => {
  const now = new Date();
  const sessions = await AdRewardSession.find({ playerId: req.player!.id, status: { $in: ['pending', 'credited'] }, expiresAt: { $gt: new Date(now.getTime() - 24 * 60 * 60_000) } }).select('sessionId status expiresAt').sort({ createdAt: -1 }).limit(20).lean();
  const recovery = sessions.map(({ sessionId, status, expiresAt }) => ({ sessionId, status, expiresAt }));
  const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance revision').lean();
  return res.json({ data: { sessions: recovery, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 } });
});

admobSsvRouter.get('/session/:sessionId', requirePlayer, async (req, res) => {
  const sessionId = String(req.params.sessionId ?? '');
  if (!/^[A-Za-z0-9_-]{32}$/.test(sessionId)) return res.status(404).json({ error: { code: 'AD_REWARD_SESSION_NOT_FOUND', message: 'Ad reward session was not found.' } });
  const adSession = await AdRewardSession.findOne({ sessionId, playerId: req.player!.id }).select('status amount expiresAt creditedAt').lean();
  if (!adSession) return res.status(404).json({ error: { code: 'AD_REWARD_SESSION_NOT_FOUND', message: 'Ad reward session was not found.' } });
  const status = adSession.status === 'pending' && adSession.expiresAt.getTime() <= Date.now() ? 'expired' : adSession.status;
  if (status === 'expired' && adSession.status === 'pending') await AdRewardSession.updateOne({ _id: adSession._id, status: 'pending' }, { $set: { status: 'expired' } });
  const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance revision').lean();
  res.json({ data: { status, amount: status === 'credited' ? adSession.amount : 0, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0, expiresAt: adSession.expiresAt, creditedAt: adSession.creditedAt ?? null } });
});

admobSsvRouter.get('/ssv', async (req, res) => {
  const rawQuery = req.originalUrl.split('?', 2)[1] ?? '';
  const parsed = parseAdmobSignedQuery(rawQuery);
  if (!parsed) return res.status(400).json({ error: { code: 'AD_SSV_INVALID', message: 'Reward verification callback is invalid.' } });
  let keys: Map<number, string>;
  try { keys = await getVerifierKeys(); }
  catch { return res.status(503).json({ error: { code: 'AD_SSV_KEYS_UNAVAILABLE', message: 'Reward verification is temporarily unavailable.' } }); }
  const publicKeyPem = keys.get(parsed.keyId);
  if (!publicKeyPem || !verifyAdmobSignature({ signedContent: parsed.signedContent, signature: parsed.signature, publicKeyPem })) {
    return res.status(400).json({ error: { code: 'AD_SSV_SIGNATURE_INVALID', message: 'Reward verification signature is invalid.' } });
  }

  const getSingle = (key: string) => parsed.parameters.getAll(key).length === 1 ? parsed.parameters.get(key) : null;
  const transactionId = getSingle('transaction_id');
  const userId = getSingle('user_id');
  const sessionId = getSingle('custom_data');
  const rewardItem = getSingle('reward_item');
  const adUnit = getSingle('ad_unit');
  const rewardAmount = Number(getSingle('reward_amount'));
  if (!transactionId || !/^[A-Za-z0-9._:-]{1,200}$/.test(transactionId) || !userId || !/^[A-Za-z0-9_-]{1,80}$/.test(userId) || !sessionId || !/^[A-Za-z0-9_-]{32}$/.test(sessionId) || rewardItem !== 'coins' || !adUnit || !Number.isSafeInteger(rewardAmount) || rewardAmount <= 0) {
    return res.status(400).json({ error: { code: 'AD_SSV_PARAMETERS_INVALID', message: 'Reward verification callback parameters are invalid.' } });
  }
  const player = await Player.findOne({ publicId: userId, status: 'active', accountType: 'linked' }).select('_id').lean();
  if (!player) return res.status(400).json({ error: { code: 'AD_SSV_PLAYER_INVALID', message: 'Reward verification player is invalid.' } });
  const adSession = await AdRewardSession.findOne({ sessionId, playerId: player._id, placement: 'bonus_coins' });
  if (!adSession) return res.status(400).json({ error: { code: 'AD_SSV_SESSION_INVALID', message: 'Reward verification session is invalid.' } });
  if (adSession.status === 'credited') return res.status(200).json({ status: 'already_processed' });
  if (adSession.expiresAt.getTime() <= Date.now()) {
    await AdRewardSession.updateOne({ _id: adSession._id, status: 'pending' }, { $set: { status: 'expired' } });
    return res.status(200).json({ status: 'expired' });
  }
  if (adSession.adUnitId !== adUnit) return res.status(400).json({ error: { code: 'AD_SSV_AD_UNIT_INVALID', message: 'Reward verification ad unit is invalid.' } });
  if (rewardAmount !== adSession.amount) return res.status(400).json({ error: { code: 'AD_SSV_REWARD_MISMATCH', message: 'Reward verification amount does not match the configured reward.' } });

  const session = new RecordSession();
  try {
    await session.withTransaction(async () => {
      const current = await AdRewardSession.findOne({ sessionId, playerId: player._id }).session(session);
      if (!current || current.status !== 'pending') return;
      await applyWalletDelta({ playerId: player._id, amount: current.amount, type: 'reward', source: 'admob_ssv', referenceId: transactionId, idempotencyKey: `admob:${transactionId}`, session });
      await RewardClaim.create([{ playerId: player._id, rewardType: 'admob_ssv', rewardKey: transactionId, amount: current.amount, referenceId: sessionId }], { session });
      current.status = 'credited';
      current.transactionId = transactionId;
      current.creditedAt = new Date();
      await current.save({ session });
    });
    return res.status(200).json({ status: 'processed' });
  } catch (error) {
    const issue = error as Error & { code?: number | string };
    if (issue.code === 11000) return res.status(200).json({ status: 'already_processed' });
    console.error(JSON.stringify({ level: 'error', event: 'admob.ssv.credit_failed', requestId: req.requestId, code: issue.code ?? 'unknown' }));
    return res.status(503).json({ error: { code: 'AD_SSV_CREDIT_FAILED', message: 'Reward could not be credited yet.' } });
  } finally { await session.endSession(); }
});
