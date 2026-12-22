import { Router } from 'express';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { RecordSession } from '../database/record-store.js';
import { databaseReady } from '../database/firestore.js';
import { z } from 'zod';
import { Player, PlayerEmailIdentity } from '../database/models/Player.js';
import { Wallet, CoinTransaction, Inventory, PlayerAchievement } from '../database/models/Economy.js';
import { Cosmetic, RedeemCode, Redemption, MigrationRecord, SynchronizationEvent } from '../database/models/Content.js';
import { PlayerProgress, PlayerSession } from '../database/models/Player.js';
import { Entitlement, Purchase, ArrowsAudit, PlayBillingJob, PlayNotification, PlayVoidedPurchase, GameplayRiskSignal } from '../database/models/Operations.js';
import { billingConfigured } from '../modules/billing/google-play.js';
import { requireAdminService } from '../middleware/admin-service.js';
import { adminEconomyRouter } from '../modules/economy/routes.js';
import { adminCosmeticRouter } from '../modules/cosmetics/routes.js';
import { adminRedeemRouter } from '../modules/redeem-codes/routes.js';
import { adminConfigRouter } from '../modules/configuration/routes.js';
import { billingSettingsAdminRouter } from '../modules/billing/admin-settings-routes.js';
import { applyWalletDelta } from '../modules/economy/wallet-ledger.js';
import { adminAchievementRouter } from '../modules/achievement-routes.js';
import { adminAnalyticsRouter } from '../modules/analytics-routes.js';
import { adminGiveawayRouter } from '../modules/giveaway-routes.js';
import { TOTAL_LEVELS } from '../../../src/game/types.js';

export const adminRouter = Router();
adminRouter.use(requireAdminService);
const eventLoopHistogram = monitorEventLoopDelay({ resolution: 20 });
eventLoopHistogram.enable();
const recoveryEmail = z.string().trim().toLowerCase().max(254).email();
const activeLinkedPlayer = { accountType: 'linked', status: 'active' } as const;

async function settleCosmeticMigrationReview(playerId: string, cosmeticId: string, session?: RecordSession) {
  const query = MigrationRecord.findOne({ playerId });
  if (session) query.session(session);
  const migration = await query;
  if (!migration) return;
  migration.unverifiedCosmeticIds = migration.unverifiedCosmeticIds.filter((id) => id !== cosmeticId);
  migration.status = migration.unverifiedCosmeticIds.length > 0 || migration.coinReviewStatus === 'review_required' ? 'review_required' : 'accepted';
  await migration.save(session ? { session } : undefined);
}

adminRouter.get('/overview', async (_req, res) => {
  const today = new Date(Date.now() - 86_400_000); const month = new Date(Date.now() - 30 * 86_400_000);
  const [totalPlayers, dailyPlayers, monthlyPlayers, levels, ledger, purchases, ads, cosmetics, activeCodes] = await Promise.all([
    Player.countDocuments({ status: { $ne: 'deleted' } }), Player.countDocuments({ lastActiveAt: { $gte: today }, status: { $ne: 'deleted' } }), Player.countDocuments({ lastActiveAt: { $gte: month }, status: { $ne: 'deleted' } }),
    PlayerProgress.aggregate([{ $group: { _id: null, total: { $sum: '$completedLevels' } } }]),
    CoinTransaction.aggregate([{ $group: { _id: '$type', total: { $sum: '$amount' } } }]),
    Purchase.countDocuments({ verifiedAt: { $ne: null }, state: { $nin: ['refunded','revoked'] } }), Entitlement.countDocuments({ entitlement: 'remove_ads', active: true }), Cosmetic.countDocuments({ available: true }), RedeemCode.countDocuments({ enabled: true, startsAt: { $lte: new Date() }, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }),
  ]);
  const sums = Object.fromEntries(ledger.map((entry) => [entry._id, entry.total]));
  res.json({ data: { generatedAt: new Date().toISOString(), dataAvailability: { revenue: 'not_collected_from_google_play', adMob: 'not_configured', gameplay: 'client_reported_unverified' }, integrations: { googlePlayBilling: await billingConfigured(), adMobReporting: false }, players: { total: totalPlayers, dailyActive: dailyPlayers, monthlyActive: monthlyPlayers, newToday: await Player.countDocuments({ createdAt: { $gte: today }, status: { $ne: 'deleted' } }) }, completedLevelsReported: levels[0]?.total ?? 0, coins: { earned: (sums.earn ?? 0) + (sums.reward ?? 0) + (sums.purchase ?? 0), spent: Math.abs(sums.spend ?? 0), adjustments: sums.adjustment ?? 0 }, verifiedPurchases: purchases, adFreeEntitlements: ads, activeCosmetics: cosmetics, activeRedeemCodes: activeCodes, backend: 'healthy' } });
});

adminRouter.get('/health/diagnostics', async (_req, res) => {
  const [pendingBillingJobs, failedBillingJobs] = await Promise.all([
    PlayBillingJob.countDocuments({ status: { $in: ['pending', 'running'] } }),
    PlayBillingJob.countDocuments({ status: 'failed' }),
  ]);
  const memory = process.memoryUsage();
  res.json({ data: {
    generatedAt: new Date().toISOString(), uptimeSeconds: Math.floor(process.uptime()),
    memoryBytes: { rss: memory.rss, heapUsed: memory.heapUsed, heapTotal: memory.heapTotal },
    eventLoopDelayMs: { mean: Number.isFinite(eventLoopHistogram.mean) ? eventLoopHistogram.mean / 1e6 : 0, p95: eventLoopHistogram.percentile(95) / 1e6 },
    database: await databaseReady() ? 'connected' : 'disconnected', purchaseFinalization: { pending: pendingBillingJobs, failed: failedBillingJobs },
  } });
});

adminRouter.get('/players', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const query: Record<string, unknown> = {};
  if (typeof req.query.status === 'string' && ['active','suspended'].includes(req.query.status)) query.status = req.query.status;
  else query.status = { $ne: 'deleted' };
  if (req.query.accountType === 'linked') query.accountType = 'linked';
  if (typeof req.query.q === 'string' && req.query.q.trim()) { const q = req.query.q.trim().slice(0, 64).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); query.$or = [{ publicId: new RegExp(q, 'i') }, { displayName: new RegExp(q, 'i') }]; }
  const [players, total] = await Promise.all([Player.find(query).select('-credentialHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Player.countDocuments(query)]);
  const ids = players.map((p) => p._id);
  const [progress, wallets, migrations] = await Promise.all([
    PlayerProgress.find({ playerId: { $in: ids } }).select('playerId unlockedLevel completedLevels totalCleared trust syncedAt').lean(),
    Wallet.find({ playerId: { $in: ids } }).select('playerId balance').lean(),
    MigrationRecord.find({ playerId: { $in: ids } }).select('playerId status coinReviewStatus createdAt').lean(),
  ]);
  const progressByPlayer = new Map(progress.map((item) => [String(item.playerId), item]));
  const walletByPlayer = new Map(wallets.map((item) => [String(item.playerId), item]));
  const migrationByPlayer = new Map(migrations.map((item) => [String(item.playerId), item]));
  const items = players.map((p) => ({ ...p, progress: progressByPlayer.get(String(p._id)) ?? null, wallet: walletByPlayer.get(String(p._id)) ?? { balance: 0 }, migration: migrationByPlayer.get(String(p._id)) ?? null }));
  res.json({ data: { items, page, limit, total } });
});
adminRouter.get('/players/:id', async (req, res) => {
  const player = await Player.findOne({ publicId: req.params.id }).select('-credentialHash').lean();
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [wallet, inventory, purchases, transactions, transactionCount, redemptions, entitlements, progress, migration, achievements, sessions, syncEvents] = await Promise.all([
    Wallet.findOne({ playerId: player._id }).lean(), Inventory.find({ playerId: player._id }).lean(), Purchase.find({ playerId: player._id }).select('-tokenHash').sort({ createdAt: -1 }).lean(), CoinTransaction.find({ playerId: player._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), CoinTransaction.countDocuments({ playerId: player._id }), Redemption.find({ playerId: player._id }).sort({ createdAt: -1 }).lean(), Entitlement.find({ playerId: player._id }).lean(), PlayerProgress.findOne({ playerId: player._id }).lean(), MigrationRecord.findOne({ playerId: player._id }).select('-payloadHash').lean(), PlayerAchievement.find({ playerId: player._id }).lean(),
    PlayerSession.find({ playerId: player._id }).select('platform createdAt lastActiveAt expiresAt revokedAt').sort({ lastActiveAt: -1 }).limit(20).lean(),
    SynchronizationEvent.find({ playerId: player._id }).select('eventId eventType receivedAt status').sort({ receivedAt: -1 }).limit(20).lean(),
  ]);
  res.json({ data: { player, progress, wallet, inventory, purchases, transactions: { items: transactions, page, limit, total: transactionCount }, redemptions, entitlements, migration, achievements, syncStatus: { lastSyncAt: syncEvents[0]?.receivedAt ?? progress?.syncedAt ?? null, recentEvents: syncEvents, sessions } } });
});
adminRouter.post('/players/recovery/lookup', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const parsed = z.object({ email: recoveryEmail }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter the player’s verified Arrows email.' } });
  const identity = await PlayerEmailIdentity.findOne({ email: parsed.data.email }).select('playerId').lean();
  const player = identity && await Player.findOne({ _id: identity.playerId, ...activeLinkedPlayer }).select('publicId displayName').lean();
  if (!player) return res.status(404).json({ error: { code: 'RECOVERY_PLAYER_NOT_FOUND', message: 'No active Arrows account has verified that email.' } });
  const progress = await PlayerProgress.findOne({ playerId: player._id }).select('unlockedLevel adminRestoredLevel').lean();
  res.json({ data: { playerId: player.publicId, displayName: player.displayName, unlockedLevel: progress?.unlockedLevel ?? 1, restoredLevel: progress?.adminRestoredLevel ?? null, maxLevel: TOTAL_LEVELS } });
});

adminRouter.patch('/players/:id/recovery', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const parsed = z.object({
    email: recoveryEmail.optional(),
    level: z.number().int().min(2).max(TOTAL_LEVELS).optional(),
    dailyCompletion: z.iso.date().optional(),
    reason: z.string().trim().min(8).max(500),
  }).strict().refine((value) => value.level !== undefined || value.dailyCompletion !== undefined).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid campaign level or daily challenge date and a reason of at least eight characters.' } });
  const { email, level, dailyCompletion, reason } = parsed.data;
  const session = new RecordSession();
  try {
    const result = await session.withTransaction(async () => {
      const identity = email ? await PlayerEmailIdentity.findOne({ email }).select('playerId').session(session).lean() : null;
      if (email && !identity) return null;
      const player = await Player.findOne({
        ...(identity ? { _id: identity.playerId } : {}), publicId: req.params.id, ...activeLinkedPlayer,
      }).select('publicId').session(session).lean();
      if (!player) return null;

      const filter = { playerId: player._id };
      const before = await PlayerProgress.findOne(filter).select('unlockedLevel adminRestoredLevel dailyCompletedDates').session(session).lean();
      const previousUnlocked = before?.unlockedLevel ?? 1;
      const previousRestored = before?.adminRestoredLevel ?? 1;
      const dates = before?.dailyCompletedDates ?? [];
      const dailyCompletionAdded = dailyCompletion !== undefined && !dates.includes(dailyCompletion);
      const campaignChanged = level !== undefined && (level > previousRestored || level > previousUnlocked);
      const unlockedLevel = Math.max(level ?? 1, previousUnlocked);
      const restoredLevel = Math.max(level ?? 1, previousRestored);
      const result = { playerId: player.publicId, changed: campaignChanged || dailyCompletionAdded, unlockedLevel, restoredLevel,
        ...(dailyCompletion ? { dailyCompletion, dailyCompletionAdded } : {}) };
      if (!result.changed) return result;
      await PlayerProgress.updateOne(filter, {
        $setOnInsert: { playerId: player._id },
        ...(campaignChanged ? { $max: { unlockedLevel, adminRestoredLevel: restoredLevel } } : {}),
        ...(dailyCompletionAdded ? { $set: { dailyCompletedDates: [...dates, dailyCompletion].slice(-5_000) } } : {}),
      }, { session, upsert: true });
      await ArrowsAudit.create([{
        adminId: req.serviceAdmin!.id, action: campaignChanged ? 'player.progress.restore_level' : 'player.progress.restore_daily', target: player.publicId, reason,
        before: { unlockedLevel: previousUnlocked, restoredLevel: before?.adminRestoredLevel ?? null, ...(dailyCompletion ? { dailyCompletionRecorded: !dailyCompletionAdded } : {}) },
        after: { unlockedLevel, restoredLevel, ...(dailyCompletion ? { dailyCompletion, dailyCompletionAdded } : {}) }, requestId: req.requestId,
      }], { session });
      return result;
    });
    if (!result) return res.status(404).json({ error: { code: 'RECOVERY_PLAYER_NOT_FOUND', message: 'No active player matched the recovery request.' } });
    res.json({ data: result });
  } finally {
    await session.endSession();
  }
});

adminRouter.patch('/players/:id', async (req, res) => {
  const parsed = z.object({ status: z.enum(['active','suspended']), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a status and an eight character reason.' } });
  const session = new RecordSession();
  let updated: { playerId: string; status: string } | undefined;
  try {
    await session.withTransaction(async () => {
      const player = await Player.findOne({ publicId: req.params.id }).session(session);
      if (!player) return;
      const before = player.status; player.status = parsed.data.status; await player.save({ session });
      await ArrowsAudit.create([{ adminId: req.serviceAdmin!.id, action: 'player.status.update', target: player.publicId, reason: parsed.data.reason, before: { status: before }, after: { status: player.status }, requestId: req.get('x-request-id') || '' }], { session });
      updated = { playerId: player.publicId, status: player.status };
    });
  } finally { await session.endSession(); }
  if (!updated) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  res.json({ data: updated });
});

adminRouter.post('/players/:id/inventory', async (req, res) => {
  const parsed = z.object({ cosmeticId: z.string().regex(/^[a-z0-9_-]{1,80}$/), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide an existing cosmetic and an eight character reason.' } });
  const [player, cosmetic] = await Promise.all([Player.findOne({ publicId: req.params.id }), Cosmetic.findOne({ cosmeticId: parsed.data.cosmeticId })]);
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  if (!cosmetic) return res.status(404).json({ error: { code: 'COSMETIC_NOT_FOUND', message: 'Cosmetic was not found.' } });
  const prior = await Inventory.findOne({ playerId: player._id, cosmeticId: cosmetic.cosmeticId });
  if (prior && prior.status === 'verified') return res.json({ data: { granted: true, duplicate: true, cosmeticId: cosmetic.cosmeticId } });
  if (prior) {
    const before = prior.status;
    prior.status = 'verified'; prior.source = 'admin_grant'; await prior.save();
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'inventory.grant', target: player.publicId, reason: parsed.data.reason, before: { cosmeticId: cosmetic.cosmeticId, status: before }, after: { cosmeticId: cosmetic.cosmeticId, status: 'verified' }, requestId: req.get('x-request-id') || '' });
    await settleCosmeticMigrationReview(String(player._id), cosmetic.cosmeticId);
    return res.json({ data: { granted: true, duplicate: false, cosmeticId: cosmetic.cosmeticId } });
  }
  await Inventory.create({ playerId: player._id, cosmeticId: cosmetic.cosmeticId, source: 'admin_grant', status: 'verified' });
  await settleCosmeticMigrationReview(String(player._id), cosmetic.cosmeticId);
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'inventory.grant', target: player.publicId, reason: parsed.data.reason, after: { cosmeticId: cosmetic.cosmeticId }, requestId: req.get('x-request-id') || '' });
  res.status(201).json({ data: { granted: true, duplicate: false, cosmeticId: cosmetic.cosmeticId } });
});

adminRouter.patch('/players/:id/migration', async (req, res) => {
  const parsed = z.object({ decision: z.enum(['approve', 'reject']), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a migration decision and an eight character reason.' } });
  const player = await Player.findOne({ publicId: req.params.id });
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const migration = await MigrationRecord.findOne({ playerId: player._id });
  if (!migration || migration.claimedCoins <= 0) return res.status(404).json({ error: { code: 'MIGRATION_CLAIM_NOT_FOUND', message: 'No legacy coin claim was found.' } });
  const next = parsed.data.decision === 'approve' ? 'approved' : 'rejected';
  if (migration.coinReviewStatus === 'approved' || migration.coinReviewStatus === 'rejected') {
    if (migration.coinReviewStatus !== next) return res.status(409).json({ error: { code: 'MIGRATION_ALREADY_REVIEWED', message: 'The legacy coin claim already has a final review decision.' } });
    const wallet = await Wallet.findOne({ playerId: player._id }).select('balance').lean();
    return res.json({ data: { reviewed: true, duplicate: true, coinReviewStatus: migration.coinReviewStatus, claimedCoins: migration.claimedCoins, walletChanged: false, balance: wallet?.balance ?? 0, reason: migration.coinReviewReason, reviewedAt: migration.coinReviewedAt } });
  }
  const session = new RecordSession();
  let response: { balance: number; duplicate: boolean } | undefined;
  try {
    await session.withTransaction(async () => {
      const current = await MigrationRecord.findById(migration._id).session(session);
      if (!current) throw Object.assign(new Error('Legacy claim was not found.'), { status: 404, code: 'MIGRATION_CLAIM_NOT_FOUND' });
      if (current.coinReviewStatus === 'approved' || current.coinReviewStatus === 'rejected') {
        if (current.coinReviewStatus !== next) throw Object.assign(new Error('The legacy coin claim already has a final review decision.'), { status: 409, code: 'MIGRATION_ALREADY_REVIEWED' });
        response = { balance: (await Wallet.findOne({ playerId: player._id }).session(session).lean())?.balance ?? 0, duplicate: true };
        return;
      }
      const before = current.coinReviewStatus;
      const walletChange = next === 'approved'
        ? await applyWalletDelta({ playerId: player._id, amount: current.claimedCoins, type: 'reward', source: 'legacy_migration_approved', referenceId: String(current._id), idempotencyKey: `legacy-migration:${current._id}`, reason: parsed.data.reason, adminId: req.serviceAdmin!.id, session })
        : { balance: (await Wallet.findOne({ playerId: player._id }).session(session).lean())?.balance ?? 0 };
      current.coinReviewStatus = next;
      current.coinPreviousReviewStatus = before;
      current.coinReviewReason = parsed.data.reason;
      current.coinReviewedBy = req.serviceAdmin!.id;
      current.coinReviewedAt = new Date();
      current.status = current.unverifiedCosmeticIds.length > 0 ? 'review_required' : 'accepted';
      await current.save({ session });
      await ArrowsAudit.create([{ adminId: req.serviceAdmin!.id, action: `migration.coins.${parsed.data.decision}`, target: player.publicId, reason: parsed.data.reason, before: { coinReviewStatus: before }, after: { coinReviewStatus: next, claimedCoins: current.claimedCoins, balance: walletChange.balance }, requestId: req.get('x-request-id') || '' }], { session });
      response = { balance: walletChange.balance, duplicate: false };
    });
  } finally { await session.endSession(); }
  res.json({ data: { reviewed: true, duplicate: response?.duplicate ?? false, coinReviewStatus: next, claimedCoins: migration.claimedCoins, walletChanged: next === 'approved' && !response?.duplicate, balance: response?.balance ?? 0, reason: parsed.data.reason, reviewedAt: new Date().toISOString() } });
});

adminRouter.patch('/players/:id/inventory/:cosmeticId', async (req, res) => {
  const parsed = z.object({ approve: z.boolean(), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide approval and an eight character review reason.' } });
  const player = await Player.findOne({ publicId: req.params.id });
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const item = await Inventory.findOne({ playerId: player._id, cosmeticId: req.params.cosmeticId });
  if (!item) return res.status(404).json({ error: { code: 'INVENTORY_ITEM_NOT_FOUND', message: 'The claimed cosmetic was not found.' } });
  if (parsed.data.approve) {
    const before = item.status;
    item.status = 'verified';
    item.source = 'admin_migration_review';
    item.previousReviewStatus = before;
    item.reviewReason = parsed.data.reason;
    item.reviewedBy = req.serviceAdmin!.id;
    item.reviewedAt = new Date();
    await item.save();
    await settleCosmeticMigrationReview(String(player._id), item.cosmeticId);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'inventory.legacy.approve', target: player.publicId, reason: parsed.data.reason, before: { cosmeticId: item.cosmeticId, status: before }, after: { cosmeticId: item.cosmeticId, status: item.status }, requestId: req.get('x-request-id') || '' });
  } else {
    if (item.status === 'verified') return res.status(409).json({ error: { code: 'INVENTORY_ALREADY_APPROVED', message: 'Verified inventory cannot be rejected by a migration review.' } });
    const before = item.status;
    item.status = 'legacy_rejected';
    item.previousReviewStatus = before;
    item.reviewReason = parsed.data.reason;
    item.reviewedBy = req.serviceAdmin!.id;
    item.reviewedAt = new Date();
    await item.save();
    await settleCosmeticMigrationReview(String(player._id), item.cosmeticId);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'inventory.legacy.reject', target: player.publicId, reason: parsed.data.reason, before: { cosmeticId: item.cosmeticId, status: before }, after: { cosmeticId: item.cosmeticId, status: item.status }, requestId: req.get('x-request-id') || '' });
  }
  res.json({ data: { cosmeticId: item.cosmeticId, status: item.status, approved: parsed.data.approve, reason: item.reviewReason, reviewedBy: item.reviewedBy, reviewedAt: item.reviewedAt, previousReviewStatus: item.previousReviewStatus } });
});

adminRouter.get('/purchases', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [items, total] = await Promise.all([Purchase.find().select('-tokenHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Purchase.countDocuments()]);
  res.json({ data: { items, page, limit, total, revenue: { value: null, availability: 'google_play_financial_reporting_not_configured' } } });
});

adminRouter.get('/purchases/fulfillment', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const status = typeof req.query.status === 'string' && ['pending', 'running', 'complete', 'failed'].includes(req.query.status) ? req.query.status : undefined;
  const filter = status ? { status } : {};
  const [items, total] = await Promise.all([PlayBillingJob.find(filter).select('-tokenHash -encryptedPurchaseToken').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), PlayBillingJob.countDocuments(filter)]);
  res.json({ data: { items, page, limit, total } });
});

adminRouter.get('/purchases/refunds', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [items, total] = await Promise.all([PlayVoidedPurchase.find().select('-tokenHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), PlayVoidedPurchase.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});

adminRouter.get('/purchases/notifications', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [items, total] = await Promise.all([PlayNotification.find().select('-tokenHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), PlayNotification.countDocuments()]);
  res.json({ data: { items, page, limit, total } });
});

adminRouter.get('/gameplay/risk', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const filter = req.query.status === 'reviewed' ? { status: 'reviewed' } : { status: 'pending_review' };
  const [items, total] = await Promise.all([GameplayRiskSignal.find(filter).select('-payloadHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), GameplayRiskSignal.countDocuments(filter)]);
  res.json({ data: { items, page, limit, total } });
});

adminRouter.patch('/gameplay/risk/:id/review', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a reason of at least eight characters.' } });
  const item = await GameplayRiskSignal.findOneAndUpdate({ _id: req.params.id, status: 'pending_review' }, { $set: { status: 'reviewed', reviewedBy: req.serviceAdmin!.id, reviewedAt: new Date(), reviewReason: parsed.data.reason } }, { new: true }).select('-payloadHash').lean();
  if (!item) return res.status(404).json({ error: { code: 'GAMEPLAY_SIGNAL_NOT_FOUND', message: 'Pending gameplay signal was not found.' } });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'gameplay.risk.review', target: String(item._id), reason: parsed.data.reason, after: { status: item.status, riskCode: item.riskCode }, requestId: req.get('x-request-id') || '' });
  res.json({ data: item });
});

adminRouter.post('/purchases/fulfillment/:id/retry', async (req, res) => {
  const parsed = z.object({ reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a reason of at least eight characters.' } });
  const job = await PlayBillingJob.findOneAndUpdate({ _id: req.params.id, status: 'failed' }, { $set: { status: 'pending', attempts: 0, nextAttemptAt: new Date(), lockedAt: null, lockOwner: '', lastErrorCode: '' } }, { new: true }).select('-tokenHash -encryptedPurchaseToken').lean();
  if (!job) return res.status(404).json({ error: { code: 'FAILED_FULFILLMENT_NOT_FOUND', message: 'A failed purchase fulfillment job was not found.' } });
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'purchase.fulfillment.retry', target: String(job._id), reason: parsed.data.reason, after: { status: 'pending' }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { id: String(job._id), status: 'pending' } });
});

adminRouter.use(adminEconomyRouter);
adminRouter.use(adminCosmeticRouter);
adminRouter.use(adminRedeemRouter);
adminRouter.use(adminConfigRouter);
adminRouter.use(adminAchievementRouter);
adminRouter.use(adminAnalyticsRouter);
adminRouter.use(adminGiveawayRouter);
adminRouter.use(billingSettingsAdminRouter);
