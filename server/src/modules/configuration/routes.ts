import { Router } from 'express';
import { z } from 'zod';
import { ConfigVersion, GameConfig } from '../../database/models/Content.js';
import { ArrowsAudit } from '../../database/models/Operations.js';

const defaults = { maintenanceMode: false, shopAvailable: true, redeemCodesAvailable: true, giveawayAvailable: false, minimumSupportedVersion: '1.0.0', recommendedVersion: '1.0.0', updateMessage: '', requiredUpdate: false, interstitialCooldownSeconds: 180, rewardedAdCoins: 0, featureFlags: {} as Record<string, boolean> };
export const configRouter = Router();
configRouter.get('/configuration', async (_req, res) => {
  const doc = await GameConfig.findOne({ key: 'active' }).lean();
  res.json({ data: { configuration: doc?.values ?? defaults, version: doc?.version ?? 0, publishedAt: doc?.publishedAt ?? null, availability: doc ? 'configured' : 'safe_defaults' } });
});

const configurationSchema = z.object({ maintenanceMode: z.boolean(), shopAvailable: z.boolean(), redeemCodesAvailable: z.boolean(), giveawayAvailable: z.boolean(), minimumSupportedVersion: z.string().regex(/^\d+\.\d+\.\d+$/), recommendedVersion: z.string().regex(/^\d+\.\d+\.\d+$/), updateMessage: z.string().max(500), requiredUpdate: z.boolean(), interstitialCooldownSeconds: z.number().int().min(0).max(86_400), rewardedAdCoins: z.number().int().min(0).max(10_000), featureFlags: z.record(z.string().regex(/^[a-z0-9_]+$/), z.boolean()).refine((obj) => Object.keys(obj).length <= 100) }).strict();
export const adminConfigRouter = Router();
adminConfigRouter.get('/configuration', async (_req, res) => {
  const [doc, history] = await Promise.all([GameConfig.findOne({ key: 'active' }).lean(), ConfigVersion.find().sort({ version: -1 }).limit(20).lean()]);
  res.json({ data: { configuration: doc?.values ?? defaults, version: doc?.version ?? 0, publishedAt: doc?.publishedAt ?? null, availability: doc ? 'configured' : 'safe_defaults', history } });
});
adminConfigRouter.patch('/configuration', async (req, res) => {
  const parsed = configurationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const current = await GameConfig.findOne({ key: 'active' });
  const version = (current?.version ?? 0) + 1;
  await ConfigVersion.create({ version, values: parsed.data, adminId: req.serviceAdmin!.id });
  const doc = await GameConfig.findOneAndUpdate({ key: 'active' }, { $set: { values: parsed.data, version, publishedAt: new Date(), updatedBy: req.serviceAdmin!.id }, $setOnInsert: { key: 'active' } }, { upsert: true, new: true, runValidators: true });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'configuration.publish', target: `version:${version}`, after: { version }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { configuration: doc.values, version: doc.version, publishedAt: doc.publishedAt } });
});
