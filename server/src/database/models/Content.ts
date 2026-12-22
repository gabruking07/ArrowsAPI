import { Mixed, RecordSchema } from '../record-schema.js';
import { defineModel } from '../record-store.js';

const CosmeticSchema = new RecordSchema({ cosmeticId: { type: String, required: true, unique: true, index: true, match: /^[a-z0-9_-]+$/ }, name: { type: String, required: true, maxlength: 100 }, description: { type: String, default: '', maxlength: 1000 }, category: { type: String, enum: ['arrow_color', 'board_style', 'board_theme'], required: true }, assetRef: { type: String, default: '' }, rarity: { type: String, enum: ['common', 'rare', 'epic', 'legendary', 'mythic', 'exclusive'], default: 'common' }, coinPrice: { type: Number, min: 0, default: 10000 }, available: { type: Boolean, default: false }, releaseAt: Date, expiresAt: Date, limitedEdition: { type: Boolean, default: false }, displayOrder: { type: Number, default: 0 } }, { timestamps: true, strict: 'throw', collection: 'cosmetics' });
export const Cosmetic = defineModel(CosmeticSchema);

const RedeemCodeSchema = new RecordSchema({ code: { type: String, required: true, unique: true, uppercase: true, index: true, maxlength: 64 }, campaign: { type: String, required: true, maxlength: 100 }, description: { type: String, default: '', maxlength: 500 }, rewardType: { type: String, enum: ['coins', 'cosmetic'], required: true }, rewardAmount: { type: Number, min: 0, default: 0 }, cosmeticId: { type: String, default: '' }, maxRedemptions: { type: Number, min: 1, required: true }, redeemedCount: { type: Number, min: 0, default: 0 }, maxPerPlayer: { type: Number, min: 1, max: 1, default: 1 }, startsAt: { type: Date, default: Date.now }, expiresAt: Date, enabled: { type: Boolean, default: true }, minLevel: { type: Number, min: 1, default: 1 } }, { timestamps: true, strict: 'throw', collection: 'redeem_codes' });
RedeemCodeSchema.index({ enabled: 1, startsAt: 1, expiresAt: 1 });
export const RedeemCode = defineModel(RedeemCodeSchema);

const RedemptionSchema = new RecordSchema({ codeId: { type: String, required: true }, playerId: { type: String, required: true }, rewardType: { type: String, required: true }, rewardAmount: { type: Number, default: 0 }, cosmeticId: { type: String, default: '' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'redemptions' });
RedemptionSchema.index({ codeId: 1, playerId: 1 }, { unique: true });
RedemptionSchema.index({ playerId: 1, createdAt: -1 });
export const Redemption = defineModel(RedemptionSchema);

const GiveawaySchema = new RecordSchema({ giveawayId: { type: String, required: true, unique: true }, title: { type: String, required: true, maxlength: 120 }, rewardType: { type: String, enum: ['coins', 'cosmetic'], required: true }, rewardAmount: { type: Number, default: 0 }, cosmeticId: { type: String, default: '' }, startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true }, maxWinners: { type: Number, min: 1, max: 1000, required: true }, maxEntries: { type: Number, min: 1, max: 10_000, default: 10_000 }, entryCount: { type: Number, min: 0, default: 0 }, minimumVerifiedLevel: { type: Number, min: 1, max: 2_001, default: 1 }, drawAlgorithm: { type: String, default: '' }, drawParticipantCount: { type: Number, default: 0 }, status: { type: String, enum: ['draft', 'scheduled', 'active', 'closed', 'cancelled'], default: 'draft' }, drawnAt: Date }, { timestamps: true, strict: 'throw', collection: 'giveaways' });
GiveawaySchema.index({ status: 1, startsAt: 1, endsAt: 1 });
export const Giveaway = defineModel(GiveawaySchema);

const GiveawayParticipantSchema = new RecordSchema({ giveawayId: { type: String, required: true }, playerId: { type: String, required: true }, joinedAt: { type: Date, default: Date.now }, selected: { type: Boolean, default: false }, claimedAt: Date }, { versionKey: false, collection: 'giveaway_participants' });
GiveawayParticipantSchema.index({ giveawayId: 1, playerId: 1 }, { unique: true });
export const GiveawayParticipant = defineModel(GiveawayParticipantSchema);

const GameConfigSchema = new RecordSchema({ key: { type: String, default: 'active', unique: true }, version: { type: Number, default: 1 }, publishedAt: Date, values: { type: Mixed, default: {} }, updatedBy: String }, { timestamps: true, strict: 'throw', collection: 'game_configurations' });
export const GameConfig = defineModel(GameConfigSchema);

const ConfigVersionSchema = new RecordSchema({ version: Number, values: Mixed, adminId: String, createdAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'configuration_versions' });
ConfigVersionSchema.index({ version: -1 }, { unique: true });
export const ConfigVersion = defineModel(ConfigVersionSchema);

const ConfigurationDraftSchema = new RecordSchema({ key: { type: String, required: true, unique: true, default: 'active' }, values: { type: Mixed, required: true }, baseVersion: { type: Number, required: true, min: 0 }, updatedBy: { type: String, required: true }, reason: { type: String, required: true, maxlength: 500 } }, { timestamps: true, strict: 'throw', collection: 'configuration_drafts' });
export const ConfigurationDraft = defineModel(ConfigurationDraftSchema);

const AnalyticsEventSchema = new RecordSchema({ playerId: { type: String, index: true }, eventId: { type: String, required: true }, schemaVersion: { type: Number, default: 1 }, eventType: { type: String, required: true, maxlength: 80 }, properties: { type: Mixed, default: {} }, occurredAt: { type: Date, default: Date.now }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'analytics_events' });
AnalyticsEventSchema.index({ playerId: 1, eventId: 1 }, { unique: true });
AnalyticsEventSchema.index({ createdAt: -1 });
AnalyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
export const AnalyticsEvent = defineModel(AnalyticsEventSchema);

const AnalyticsConsentSchema = new RecordSchema({ playerId: { type: String, required: true, unique: true }, consent: { type: Boolean, required: true, default: false }, updatedAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'analytics_consent' });
export const AnalyticsConsent = defineModel(AnalyticsConsentSchema);

const MigrationSchema = new RecordSchema({ playerId: { type: String, required: true }, migrationId: { type: String, required: true }, schemaVersion: { type: Number, required: true }, payloadHash: { type: String, required: true }, sourceKeys: { type: [String], default: [] }, claimedCoins: { type: Number, min: 0, default: 0 }, coinReviewStatus: { type: String, enum: ['none', 'review_required', 'approved', 'rejected'], default: 'none' }, coinReviewReason: { type: String, default: '' }, coinReviewedBy: { type: String, default: '' }, coinReviewedAt: Date, coinPreviousReviewStatus: { type: String, default: '' }, claimedCosmeticIds: { type: [String], default: [] }, unverifiedCosmeticIds: { type: [String], default: [] }, claimedAchievements: { type: [String], default: [] }, status: { type: String, enum: ['accepted', 'review_required'], default: 'accepted' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'migration_records' });
MigrationSchema.index({ playerId: 1, migrationId: 1 }, { unique: true });
MigrationSchema.index({ coinReviewStatus: 1, createdAt: -1 });
export const MigrationRecord = defineModel(MigrationSchema);

const SyncEventSchema = new RecordSchema({ playerId: { type: String, required: true }, eventId: { type: String, required: true }, eventType: { type: String, required: true }, payloadHash: { type: String, required: true }, receivedAt: { type: Date, default: Date.now }, status: { type: String, enum: ['accepted', 'duplicate', 'rejected'], default: 'accepted' } }, { versionKey: false, strict: 'throw', collection: 'synchronization_events' });
SyncEventSchema.index({ playerId: 1, eventId: 1 }, { unique: true });
SyncEventSchema.index({ receivedAt: -1 });
export const SynchronizationEvent = defineModel(SyncEventSchema);
