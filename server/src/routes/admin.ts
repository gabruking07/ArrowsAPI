import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Player } from '../database/models/Player.js';
import { Wallet, CoinTransaction, Inventory, PlayerAchievement } from '../database/models/Economy.js';
import { Cosmetic, RedeemCode, Redemption, MigrationRecord, SynchronizationEvent } from '../database/models/Content.js';
import { PlayerProgress, PlayerSession } from '../database/models/Player.js';
import { Entitlement, Purchase, ArrowsAudit } from '../database/models/Operations.js';
import { billingConfigured } from '../modules/billing/google-play.js';
import { requireAdminService } from '../middleware/admin-service.js';
import { adminEconomyRouter } from '../modules/economy/routes.js';
import { adminCosmeticRouter } from '../modules/cosmetics/routes.js';
import { adminRedeemRouter } from '../modules/redeem-codes/routes.js';
import { adminConfigRouter } from '../modules/configuration/routes.js';
import { billingSettingsAdminRouter } from '../modules/billing/admin-settings-routes.js';

export const adminRouter = Router();
adminRouter.use(requireAdminService);

async function settleCosmeticMigrationReview(playerId: string, cosmeticId: string, session?: mongoose.ClientSession) {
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
  res.json({ data: { generatedAt: new Date().toISOString(), dataAvailability: { revenue: 'not_collected_from_google_play', adMob: 'not_configured', gameplay: 'client_reported_unverified' }, integrations: { googlePlayBilling: await billingConfigured(), adMobReporting: false, firebaseMessaging: false }, players: { total: totalPlayers, dailyActive: dailyPlayers, monthlyActive: monthlyPlayers, newToday: await Player.countDocuments({ createdAt: { $gte: today }, status: { $ne: 'deleted' } }) }, completedLevelsReported: levels[0]?.total ?? 0, coins: { earned: (sums.earn ?? 0) + (sums.reward ?? 0) + (sums.purchase ?? 0), spent: Math.abs(sums.spend ?? 0), adjustments: sums.adjustment ?? 0 }, verifiedPurchases: purchases, adFreeEntitlements: ads, activeCosmetics: cosmetics, activeRedeemCodes: activeCodes, backend: 'healthy' } });
});

adminRouter.get('/players', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const query: Record<string, unknown> = {};
  if (typeof req.query.status === 'string' && ['active','suspended'].includes(req.query.status)) query.status = req.query.status;
  else query.status = { $ne: 'deleted' };
  if (typeof req.query.accountType === 'string' && ['guest','linked'].includes(req.query.accountType)) query.accountType = req.query.accountType;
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
adminRouter.patch('/players/:id', async (req, res) => {
  const parsed = z.object({ status: z.enum(['active','suspended']), reason: z.string().trim().min(8).max(500) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Provide a status and an eight character reason.' } });
  const session = await mongoose.startSession();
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
    return res.json({ data: { reviewed: true, duplicate: true, coinReviewStatus: migration.coinReviewStatus, claimedCoins: migration.claimedCoins, walletChanged: false } });
  }
  const before = migration.coinReviewStatus;
  migration.coinReviewStatus = next;
  migration.status = migration.unverifiedCosmeticIds.length > 0 ? 'review_required' : 'accepted';
  await migration.save();
  await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: `migration.coins.${parsed.data.decision}`, target: player.publicId, reason: parsed.data.reason, before: { coinReviewStatus: before }, after: { coinReviewStatus: migration.coinReviewStatus, claimedCoins: migration.claimedCoins }, requestId: req.get('x-request-id') || '' });
  res.json({ data: { reviewed: true, duplicate: false, coinReviewStatus: migration.coinReviewStatus, claimedCoins: migration.claimedCoins, walletChanged: false } });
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
    await item.save();
    await settleCosmeticMigrationReview(String(player._id), item.cosmeticId);
    await ArrowsAudit.create({ adminId: req.serviceAdmin!.id, action: 'inventory.legacy.approve', target: player.publicId, reason: parsed.data.reason, before: { cosmeticId: item.cosmeticId, status: before }, after: { cosmeticId: item.cosmeticId, status: item.status }, requestId: req.get('x-request-id') || '' });
  }
  res.json({ data: { cosmeticId: item.cosmeticId, status: item.status, approved: parsed.data.approve } });
});

adminRouter.get('/purchases', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
  const [items, total] = await Promise.all([Purchase.find().select('-tokenHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Purchase.countDocuments()]);
  res.json({ data: { items, page, limit, total, revenue: { value: null, availability: 'google_play_financial_reporting_not_configured' } } });
});

adminRouter.use(adminEconomyRouter);
adminRouter.use(adminCosmeticRouter);
adminRouter.use(adminRedeemRouter);
adminRouter.use(adminConfigRouter);
adminRouter.use(billingSettingsAdminRouter);
