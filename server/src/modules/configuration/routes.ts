import { Router } from 'express';
import { RecordSession } from '../../database/record-store.js';
import { z } from 'zod';
import { ConfigVersion, ConfigurationDraft, GameConfig } from '../../database/models/Content.js';
import { ArrowsAudit } from '../../database/models/Operations.js';

const defaults = { maintenanceMode: false, shopAvailable: true, redeemCodesAvailable: true, giveawayAvailable: false, minimumSupportedVersion: '1.0.0', recommendedVersion: '1.0.0', updateMessage: '', requiredUpdate: false, interstitialCooldownSeconds: 180, rewardedAdCoins: 0, rewardedAdUnitId: '', campaignLevelCoins: 15, dailyChallengeCoins: 50, challengeCoins: 40, featureFlags: {} as Record<string, boolean> };
export const configRouter = Router();
function publicProjection(values: unknown) {
  const raw = values && typeof values === 'object' && !Array.isArray(values) ? values as Record<string, unknown> : {};
  const featureFlags = raw.featureFlags && typeof raw.featureFlags === 'object' && !Array.isArray(raw.featureFlags)
    ? Object.fromEntries(Object.entries(raw.featureFlags as Record<string, unknown>).filter(([key, value]) => /^[a-z0-9_]+$/.test(key) && typeof value === 'boolean').slice(0, 100))
    : {};
  return {
    maintenanceMode: typeof raw.maintenanceMode === 'boolean' ? raw.maintenanceMode : defaults.maintenanceMode,
    shopAvailable: typeof raw.shopAvailable === 'boolean' ? raw.shopAvailable : defaults.shopAvailable,
    redeemCodesAvailable: typeof raw.redeemCodesAvailable === 'boolean' ? raw.redeemCodesAvailable : defaults.redeemCodesAvailable,
    giveawayAvailable: typeof raw.giveawayAvailable === 'boolean' ? raw.giveawayAvailable : defaults.giveawayAvailable,
    minimumSupportedVersion: typeof raw.minimumSupportedVersion === 'string' ? raw.minimumSupportedVersion : defaults.minimumSupportedVersion,
    recommendedVersion: typeof raw.recommendedVersion === 'string' ? raw.recommendedVersion : defaults.recommendedVersion,
    updateMessage: typeof raw.updateMessage === 'string' ? raw.updateMessage.slice(0, 500) : defaults.updateMessage,
    requiredUpdate: typeof raw.requiredUpdate === 'boolean' ? raw.requiredUpdate : defaults.requiredUpdate,
    interstitialCooldownSeconds: Number.isInteger(raw.interstitialCooldownSeconds) && Number(raw.interstitialCooldownSeconds) >= 0 && Number(raw.interstitialCooldownSeconds) <= 86_400 ? Number(raw.interstitialCooldownSeconds) : defaults.interstitialCooldownSeconds,
    rewardedAdCoins: Number.isInteger(raw.rewardedAdCoins) && Number(raw.rewardedAdCoins) >= 0 && Number(raw.rewardedAdCoins) <= 10_000 ? Number(raw.rewardedAdCoins) : defaults.rewardedAdCoins,
    rewardedAdUnitId: typeof raw.rewardedAdUnitId === 'string' && raw.rewardedAdUnitId.length <= 200 ? raw.rewardedAdUnitId : defaults.rewardedAdUnitId,
    campaignLevelCoins: Number.isInteger(raw.campaignLevelCoins) && Number(raw.campaignLevelCoins) >= 0 && Number(raw.campaignLevelCoins) <= 10_000 ? Number(raw.campaignLevelCoins) : defaults.campaignLevelCoins,
    dailyChallengeCoins: Number.isInteger(raw.dailyChallengeCoins) && Number(raw.dailyChallengeCoins) >= 0 && Number(raw.dailyChallengeCoins) <= 10_000 ? Number(raw.dailyChallengeCoins) : defaults.dailyChallengeCoins,
    challengeCoins: Number.isInteger(raw.challengeCoins) && Number(raw.challengeCoins) >= 0 && Number(raw.challengeCoins) <= 10_000 ? Number(raw.challengeCoins) : defaults.challengeCoins,
    featureFlags,
  };
}
async function servePublicConfiguration(req: import('express').Request, res: import('express').Response) {
  const doc = await GameConfig.findOne({ key: 'active' }).lean();
  const version = doc?.version ?? 0;
  const etag = `W/\"arrows-config-${version}\"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  res.setHeader('X-Config-Version', String(version));
  if (req.get('if-none-match') === etag) return res.status(304).end();
  return res.json({ data: { configuration: publicProjection(doc?.values), version, publishedAt: doc?.publishedAt ?? null, availability: doc ? 'configured' : 'safe_defaults' } });
}
configRouter.get('/configuration', servePublicConfiguration);
configRouter.get('/game/configuration', servePublicConfiguration);

const configurationSchema = z.object({ maintenanceMode: z.boolean(), shopAvailable: z.boolean(), redeemCodesAvailable: z.boolean(), giveawayAvailable: z.boolean(), minimumSupportedVersion: z.string().regex(/^\d+\.\d+\.\d+$/), recommendedVersion: z.string().regex(/^\d+\.\d+\.\d+$/), updateMessage: z.string().max(500), requiredUpdate: z.boolean(), interstitialCooldownSeconds: z.number().int().min(0).max(86_400), rewardedAdCoins: z.number().int().min(0).max(10_000), rewardedAdUnitId: z.string().max(200).default(''), campaignLevelCoins: z.number().int().min(0).max(10_000).default(15), dailyChallengeCoins: z.number().int().min(0).max(10_000).default(50), challengeCoins: z.number().int().min(0).max(10_000).default(40), featureFlags: z.record(z.string().regex(/^[a-z0-9_]+$/), z.boolean()).refine((obj) => Object.keys(obj).length <= 100) }).strict();
export const adminConfigRouter = Router();
adminConfigRouter.get('/configuration', async (_req, res) => {
  const [doc, history] = await Promise.all([GameConfig.findOne({ key: 'active' }).lean(), ConfigVersion.find().sort({ version: -1 }).limit(20).lean()]);
  res.json({ data: { configuration: doc?.values ?? defaults, version: doc?.version ?? 0, publishedAt: doc?.publishedAt ?? null, availability: doc ? 'configured' : 'safe_defaults', history } });
});
adminConfigRouter.patch('/configuration', async (req, res) => {
  const parsed = configurationSchema.extend({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join(' ') } });
  const { reason, ...configuration } = parsed.data;
  const result = await publishConfiguration(configuration, req.serviceAdmin!.id, 'configuration.publish', req.get('x-request-id') || '', reason);
  res.json({ data: result });
});

adminConfigRouter.get('/configuration/draft', async (_req, res) => {
  const [draft, active] = await Promise.all([ConfigurationDraft.findOne({ key: 'active' }).lean(), GameConfig.findOne({ key: 'active' }).select('version').lean()]);
  res.json({ data: { draft: draft ? { values: draft.values, baseVersion: draft.baseVersion, updatedBy: draft.updatedBy, updatedAt: draft.updatedAt, reason: draft.reason } : null, currentVersion: active?.version ?? 0 } });
});

adminConfigRouter.put('/configuration/draft', async (req, res) => {
  const parsed = z.object({ configuration: configurationSchema, reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid configuration draft and an eight character reason are required.' } });
  const current = await GameConfig.findOne({ key: 'active' }).select('version').lean();
  const draft = await ConfigurationDraft.findOneAndUpdate({ key: 'active' }, { $set: { values: parsed.data.configuration, baseVersion: current?.version ?? 0, updatedBy: req.serviceAdmin!.id, reason: parsed.data.reason } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'configuration.draft.save', target: 'active', reason: parsed.data.reason, after: { baseVersion: draft?.baseVersion }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { draft: draft ? { values: draft.values, baseVersion: draft.baseVersion, updatedBy: draft.updatedBy, updatedAt: draft.updatedAt } : null } });
});

adminConfigRouter.post('/configuration/draft/publish', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'An eight character publication reason is required.' } });
  const draft = await ConfigurationDraft.findOne({ key: 'active' }).lean();
  if (!draft) return res.status(404).json({ error: { code: 'CONFIG_DRAFT_NOT_FOUND', message: 'There is no configuration draft to publish.' } });
  const values = configurationSchema.safeParse(draft.values);
  if (!values.success) return res.status(409).json({ error: { code: 'CONFIG_DRAFT_INVALID', message: 'The configuration draft is no longer valid.' } });
  const active = await GameConfig.findOne({ key: 'active' }).select('version').lean();
  if ((active?.version ?? 0) !== draft.baseVersion) return res.status(409).json({ error: { code: 'CONFIG_DRAFT_STALE', message: 'Configuration changed after this draft was saved. Save the draft again before publishing.' } });
  const result = await publishConfiguration(values.data, req.serviceAdmin!.id, 'configuration.draft.publish', req.get('x-request-id') || '', parsed.data.reason, undefined, draft.baseVersion);
  await ConfigurationDraft.deleteOne({ _id: draft._id });
  res.json({ data: result });
});

adminConfigRouter.post('/configuration/rollback/:version', async (req, res) => {
  const version = Number(req.params.version);
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!Number.isSafeInteger(version) || version < 1 || !parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid configuration version and reason are required.' } });
  const previous = await ConfigVersion.findOne({ version }).lean();
  if (!previous) return res.status(404).json({ error: { code: 'CONFIG_VERSION_NOT_FOUND', message: 'Configuration version was not found.' } });
  const safePrevious = configurationSchema.safeParse(previous.values);
  if (!safePrevious.success) return res.status(409).json({ error: { code: 'CONFIG_VERSION_INVALID', message: 'The selected configuration version is not valid for rollback.' } });
  const result = await publishConfiguration(safePrevious.data, req.serviceAdmin!.id, 'configuration.rollback', req.get('x-request-id') || '', parsed.data.reason, version);
  res.json({ data: result });
});

async function publishConfiguration(values: z.infer<typeof configurationSchema>, adminId: string, action: string, requestId: string, reason = '', restoredFromVersion?: number, expectedVersion?: number) {
  const session = new RecordSession();
  let result: { configuration: unknown; version: number; publishedAt: Date } | undefined;
  try {
    await session.withTransaction(async () => {
      const current = await GameConfig.findOne({ key: 'active' }).session(session).lean();
      if (expectedVersion !== undefined && (current?.version ?? 0) !== expectedVersion) throw Object.assign(new Error('Configuration changed after this draft was saved.'), { status: 409, code: 'CONFIG_DRAFT_STALE' });
      const version = (current?.version ?? 0) + 1;
      const publishedAt = new Date();
      await ConfigVersion.create([{ version, values, adminId }], { session });
      const doc = await GameConfig.findOneAndUpdate({ key: 'active' }, { $set: { values, version, publishedAt, updatedBy: adminId }, $setOnInsert: { key: 'active' } }, { upsert: true, new: true, runValidators: true, session });
      if (!doc) throw new Error('Unable to persist game configuration.');
      await ArrowsAudit.create([{ adminId, action, target: `version:${version}`, reason, after: { version, ...(restoredFromVersion ? { restoredFromVersion } : {}) }, requestId }], { session });
      await ConfigurationDraft.deleteOne({ key: 'active' }, { session });
      result = { configuration: publicProjection(doc.values), version: doc.version, publishedAt: doc.publishedAt ?? publishedAt };
    });
  } finally { await session.endSession(); }
  if (!result) throw new Error('Configuration publication did not complete.');
  return result;
}
