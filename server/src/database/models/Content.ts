import mongoose, { Schema } from 'mongoose';

const CosmeticSchema = new Schema({ cosmeticId: { type: String, required: true, unique: true, index: true, match: /^[a-z0-9_-]+$/ }, name: { type: String, required: true, maxlength: 100 }, description: { type: String, default: '', maxlength: 1000 }, category: { type: String, enum: ['arrow_color', 'board_style', 'board_theme'], required: true }, assetRef: { type: String, default: '' }, rarity: { type: String, enum: ['common', 'rare', 'epic', 'legendary', 'mythic', 'exclusive'], default: 'common' }, coinPrice: { type: Number, min: 0, default: 10000 }, available: { type: Boolean, default: false }, releaseAt: Date, expiresAt: Date, limitedEdition: { type: Boolean, default: false }, displayOrder: { type: Number, default: 0 } }, { timestamps: true, strict: 'throw', collection: 'cosmetics' });
export const Cosmetic = mongoose.model('Cosmetic', CosmeticSchema);

const RedeemCodeSchema = new Schema({ code: { type: String, required: true, unique: true, uppercase: true, index: true, maxlength: 64 }, campaign: { type: String, required: true, maxlength: 100 }, description: { type: String, default: '', maxlength: 500 }, rewardType: { type: String, enum: ['coins', 'cosmetic'], required: true }, rewardAmount: { type: Number, min: 0, default: 0 }, cosmeticId: { type: String, default: '' }, maxRedemptions: { type: Number, min: 1, required: true }, redeemedCount: { type: Number, min: 0, default: 0 }, maxPerPlayer: { type: Number, min: 1, max: 1, default: 1 }, startsAt: { type: Date, default: Date.now }, expiresAt: Date, enabled: { type: Boolean, default: true }, minLevel: { type: Number, min: 1, default: 1 } }, { timestamps: true, strict: 'throw', collection: 'redeem_codes' });
RedeemCodeSchema.index({ enabled: 1, startsAt: 1, expiresAt: 1 });
export const RedeemCode = mongoose.model('RedeemCode', RedeemCodeSchema);

const RedemptionSchema = new Schema({ codeId: { type: Schema.Types.ObjectId, required: true }, playerId: { type: Schema.Types.ObjectId, required: true }, rewardType: { type: String, required: true }, rewardAmount: { type: Number, default: 0 }, cosmeticId: { type: String, default: '' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'redemptions' });
RedemptionSchema.index({ codeId: 1, playerId: 1 }, { unique: true });
RedemptionSchema.index({ playerId: 1, createdAt: -1 });
export const Redemption = mongoose.model('Redemption', RedemptionSchema);

const GiveawaySchema = new Schema({ giveawayId: { type: String, required: true, unique: true }, title: { type: String, required: true, maxlength: 120 }, rewardType: { type: String, enum: ['coins', 'cosmetic'], required: true }, rewardAmount: { type: Number, default: 0 }, cosmeticId: { type: String, default: '' }, startsAt: { type: Date, required: true }, endsAt: { type: Date, required: true }, maxWinners: { type: Number, min: 1, max: 1000, required: true }, maxEntries: { type: Number, min: 1, max: 10_000, default: 10_000 }, entryCount: { type: Number, min: 0, default: 0 }, minimumVerifiedLevel: { type: Number, min: 1, max: 2_001, default: 1 }, drawAlgorithm: { type: String, default: '' }, drawParticipantCount: { type: Number, default: 0 }, status: { type: String, enum: ['draft', 'scheduled', 'active', 'closed', 'cancelled'], default: 'draft' }, drawnAt: Date }, { timestamps: true, strict: 'throw', collection: 'giveaways' });
GiveawaySchema.index({ status: 1, startsAt: 1, endsAt: 1 });
export const Giveaway = mongoose.model('Giveaway', GiveawaySchema);

const GiveawayParticipantSchema = new Schema({ giveawayId: { type: String, required: true }, playerId: { type: Schema.Types.ObjectId, required: true }, joinedAt: { type: Date, default: Date.now }, selected: { type: Boolean, default: false }, claimedAt: Date }, { versionKey: false, collection: 'giveaway_participants' });
GiveawayParticipantSchema.index({ giveawayId: 1, playerId: 1 }, { unique: true });
export const GiveawayParticipant = mongoose.model('GiveawayParticipant', GiveawayParticipantSchema);

const GameConfigSchema = new Schema({ key: { type: String, default: 'active', unique: true }, version: { type: Number, default: 1 }, publishedAt: Date, values: { type: Schema.Types.Mixed, default: {} }, updatedBy: String }, { timestamps: true, strict: 'throw', collection: 'game_configurations' });
export const GameConfig = mongoose.model('GameConfig', GameConfigSchema);

const ConfigVersionSchema = new Schema({ version: Number, values: Schema.Types.Mixed, adminId: String, createdAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'configuration_versions' });
ConfigVersionSchema.index({ version: -1 }, { unique: true });
export const ConfigVersion = mongoose.model('ConfigVersion', ConfigVersionSchema);

const ConfigurationDraftSchema = new Schema({ key: { type: String, required: true, unique: true, default: 'active' }, values: { type: Schema.Types.Mixed, required: true }, baseVersion: { type: Number, required: true, min: 0 }, updatedBy: { type: String, required: true }, reason: { type: String, required: true, maxlength: 500 } }, { timestamps: true, strict: 'throw', collection: 'configuration_drafts' });
export const ConfigurationDraft = mongoose.model('ConfigurationDraft', ConfigurationDraftSchema);

const AnalyticsEventSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, index: true }, eventId: { type: String, required: true }, schemaVersion: { type: Number, default: 1 }, eventType: { type: String, required: true, maxlength: 80 }, properties: { type: Schema.Types.Mixed, default: {} }, occurredAt: { type: Date, default: Date.now }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'analytics_events' });
AnalyticsEventSchema.index({ playerId: 1, eventId: 1 }, { unique: true });
AnalyticsEventSchema.index({ createdAt: -1 });
AnalyticsEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
export const AnalyticsEvent = mongoose.model('AnalyticsEvent', AnalyticsEventSchema);

const AnalyticsConsentSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true, unique: true }, consent: { type: Boolean, required: true, default: false }, updatedAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'analytics_consent' });
export const AnalyticsConsent = mongoose.model('AnalyticsConsent', AnalyticsConsentSchema);

const MigrationSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, migrationId: { type: String, required: true }, schemaVersion: { type: Number, required: true }, payloadHash: { type: String, required: true }, sourceKeys: { type: [String], default: [] }, claimedCoins: { type: Number, min: 0, default: 0 }, coinReviewStatus: { type: String, enum: ['none', 'review_required', 'approved', 'rejected'], default: 'none' }, coinReviewReason: { type: String, default: '' }, coinReviewedBy: { type: String, default: '' }, coinReviewedAt: Date, coinPreviousReviewStatus: { type: String, default: '' }, claimedCosmeticIds: { type: [String], default: [] }, unverifiedCosmeticIds: { type: [String], default: [] }, claimedAchievements: { type: [String], default: [] }, status: { type: String, enum: ['accepted', 'review_required'], default: 'accepted' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'migration_records' });
MigrationSchema.index({ playerId: 1, migrationId: 1 }, { unique: true });
MigrationSchema.index({ coinReviewStatus: 1, createdAt: -1 });
export const MigrationRecord = mongoose.model('MigrationRecord', MigrationSchema);

const SyncEventSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, eventId: { type: String, required: true }, eventType: { type: String, required: true }, payloadHash: { type: String, required: true }, receivedAt: { type: Date, default: Date.now }, status: { type: String, enum: ['accepted', 'duplicate', 'rejected'], default: 'accepted' } }, { versionKey: false, strict: 'throw', collection: 'synchronization_events' });
SyncEventSchema.index({ playerId: 1, eventId: 1 }, { unique: true });
SyncEventSchema.index({ receivedAt: -1 });
export const SynchronizationEvent = mongoose.model('SynchronizationEvent', SyncEventSchema);
