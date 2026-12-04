import mongoose, { Schema } from 'mongoose';

const WalletSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true }, balance: { type: Number, required: true, min: 0, default: 0 }, debtBalance: { type: Number, required: true, min: 0, default: 0 }, revision: { type: Number, required: true, min: 0, default: 0 }, updatedAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'coin_wallets' });
export const Wallet = mongoose.model('Wallet', WalletSchema);

const TransactionSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, index: true },
  type: { type: String, enum: ['earn', 'purchase', 'spend', 'reward', 'refund', 'adjustment', 'reversal'], required: true },
  amount: { type: Number, required: true }, grossAmount: { type: Number, default: null }, debtApplied: { type: Number, default: 0 }, debtChange: { type: Number, default: 0 }, previousBalance: { type: Number, required: true }, updatedBalance: { type: Number, required: true, min: 0 }, previousDebtBalance: { type: Number, default: 0 }, updatedDebtBalance: { type: Number, default: 0 },
  source: { type: String, required: true }, referenceId: { type: String, default: '' }, idempotencyKey: { type: String, required: true },
  adminId: { type: String, default: null }, reason: { type: String, default: '' }, createdAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'coin_transactions' });
TransactionSchema.index({ playerId: 1, createdAt: -1 });
TransactionSchema.index({ idempotencyKey: 1 }, { unique: true });
export const CoinTransaction = mongoose.model('CoinTransaction', TransactionSchema);

const InventorySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true }, cosmeticId: { type: String, required: true },
  acquiredAt: { type: Date, default: Date.now }, source: { type: String, required: true },
  status: { type: String, enum: ['verified', 'legacy_pending_review', 'legacy_rejected'], default: 'verified' },
  reviewReason: { type: String, default: '' },
  reviewedBy: { type: String, default: '' },
  reviewedAt: Date,
  previousReviewStatus: { type: String, default: '' },
}, { versionKey: false, collection: 'player_inventory' });
InventorySchema.index({ playerId: 1, cosmeticId: 1 }, { unique: true });
InventorySchema.index({ playerId: 1, acquiredAt: -1 });
export const Inventory = mongoose.model('Inventory', InventorySchema);

const CoinPackageSchema = new Schema({ productId: { type: String, required: true, unique: true }, coins: { type: Number, required: true, min: 1, max: 1_000_000_000 }, bonusCoins: { type: Number, default: 0, min: 0, max: 1_000_000_000 }, description: { type: String, default: '', maxlength: 500 }, version: { type: Number, default: 1, min: 1 }, enabled: { type: Boolean, default: true }, displayOrder: { type: Number, default: 0 }, updatedBy: { type: String, default: '' } }, { timestamps: true, strict: 'throw', collection: 'coin_packages' });
export const CoinPackage = mongoose.model('CoinPackage', CoinPackageSchema);

const AchievementSchema = new Schema({ achievementId: { type: String, required: true, unique: true }, name: { type: String, required: true }, description: { type: String, default: '' }, rule: { type: Schema.Types.Mixed, default: {} }, active: { type: Boolean, default: true } }, { timestamps: true, strict: 'throw', collection: 'achievements' });
export const Achievement = mongoose.model('Achievement', AchievementSchema);

const PlayerAchievementSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, achievementId: { type: String, required: true }, achievedAt: { type: Date, default: Date.now }, trust: { type: String, enum: ['client_reported_unverified', 'server_verified'], default: 'client_reported_unverified' }, rewardCoinsSnapshot: { type: Number, min: 0, default: 0 }, claimStatus: { type: String, enum: ['no_reward', 'available', 'claimed', 'legacy_granted'], default: 'no_reward' }, rewardClaimedAt: Date }, { versionKey: false, collection: 'player_achievements' });
PlayerAchievementSchema.index({ playerId: 1, achievementId: 1 }, { unique: true });
export const PlayerAchievement = mongoose.model('PlayerAchievement', PlayerAchievementSchema);

const DailyRewardSchema = new Schema({ day: { type: Number, required: true, min: 1, max: 365 }, coins: { type: Number, required: true, min: 0 }, active: { type: Boolean, default: true } }, { timestamps: true, strict: 'throw', collection: 'daily_rewards' });
DailyRewardSchema.index({ day: 1 }, { unique: true });
export const DailyReward = mongoose.model('DailyReward', DailyRewardSchema);

const RewardClaimSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, rewardType: { type: String, required: true }, rewardKey: { type: String, required: true }, amount: { type: Number, default: 0 }, referenceId: { type: String, default: '' }, claimedAt: { type: Date, default: Date.now } }, { versionKey: false, collection: 'reward_claims' });
RewardClaimSchema.index({ playerId: 1, rewardType: 1, rewardKey: 1 }, { unique: true });
export const RewardClaim = mongoose.model('RewardClaim', RewardClaimSchema);
