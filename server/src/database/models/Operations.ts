import mongoose, { Schema } from 'mongoose';

const PurchaseSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true, index: true }, productId: { type: String, required: true }, tokenHash: { type: String, required: true, unique: true, select: false }, verifiedAt: Date, state: { type: String, enum: ['verified', 'consume_pending', 'acknowledge_pending', 'refunded', 'revoked'], default: 'verified' }, coinsGranted: { type: Number, default: 0 }, packageVersion: { type: Number, default: 0 }, packageBaseCoins: { type: Number, default: 0 }, packageBonusCoins: { type: Number, default: 0 }, coinsReversed: { type: Number, default: 0 }, coinRecoveryShortfall: { type: Number, default: 0 }, entitlement: { type: String, default: '' }, orderId: { type: String, default: '' }, currency: { type: String, default: '' }, priceMicros: { type: Number, default: null } }, { timestamps: true, strict: 'throw', collection: 'purchases' });
PurchaseSchema.index({ playerId: 1, createdAt: -1 });
export const Purchase = mongoose.model('Purchase', PurchaseSchema);

const EntitlementSchema = new Schema({ playerId: { type: Schema.Types.ObjectId, required: true }, entitlement: { type: String, required: true }, purchaseId: { type: Schema.Types.ObjectId, required: true }, active: { type: Boolean, default: true }, grantedAt: { type: Date, default: Date.now }, revokedAt: Date }, { versionKey: false, collection: 'entitlements' });
EntitlementSchema.index({ playerId: 1, entitlement: 1 }, { unique: true });
export const Entitlement = mongoose.model('Entitlement', EntitlementSchema);

const AuditSchema = new Schema({ adminId: { type: String, required: true }, action: { type: String, required: true }, target: { type: String, required: true }, reason: { type: String, default: '' }, before: Schema.Types.Mixed, after: Schema.Types.Mixed, requestId: { type: String, default: '' }, createdAt: { type: Date, default: Date.now } }, { versionKey: false, strict: 'throw', collection: 'audit_logs' });
AuditSchema.index({ createdAt: -1 });
AuditSchema.index({ target: 1, createdAt: -1 });
export const ArrowsAudit = mongoose.model('ArrowsAudit', AuditSchema);

const NonceSchema = new Schema({ nonce: { type: String, required: true, unique: true }, expiresAt: { type: Date, required: true } }, { versionKey: false, collection: 'service_nonces' });
NonceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ServiceNonce = mongoose.model('ServiceNonce', NonceSchema);

const GameplayCompletionSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true },
  eventId: { type: String, required: true },
  puzzleKey: { type: String, required: true },
  generatorVersion: { type: String, default: 'legacy-unversioned' },
  puzzleSeed: { type: String, default: '' },
  mode: { type: String, enum: ['campaign', 'daily', 'challenge', 'custom'], required: true },
  payloadHash: { type: String, required: true },
  status: { type: String, enum: ['verified', 'rejected'], required: true },
  reward: { type: Number, default: 0 },
  riskFlags: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'gameplay_completions' });
GameplayCompletionSchema.index({ playerId: 1, eventId: 1 }, { unique: true });
GameplayCompletionSchema.index({ playerId: 1, puzzleKey: 1 }, { unique: true, partialFilterExpression: { status: 'verified' } });
GameplayCompletionSchema.index({ createdAt: -1 });
export const GameplayCompletion = mongoose.model('GameplayCompletion', GameplayCompletionSchema);

const VerifiedProgressSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true },
  campaignUnlockedLevel: { type: Number, min: 1, max: 2_001, default: 1 },
  verifiedCampaignClears: { type: Number, min: 0, default: 0 },
  updatedAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'verified_player_progress' });
VerifiedProgressSchema.index({ campaignUnlockedLevel: 1 });
export const VerifiedProgress = mongoose.model('VerifiedProgress', VerifiedProgressSchema);

const GameplayRiskSignalSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true },
  eventId: { type: String, required: true },
  mode: { type: String, enum: ['campaign', 'daily', 'challenge', 'custom'], required: true },
  riskCode: { type: String, required: true },
  payloadHash: { type: String, required: true },
  status: { type: String, enum: ['pending_review', 'reviewed'], default: 'pending_review' },
  reviewReason: { type: String, default: '' },
  reviewedBy: { type: String, default: '' },
  reviewedAt: Date,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'gameplay_risk_signals' });
GameplayRiskSignalSchema.index({ playerId: 1, eventId: 1, riskCode: 1 }, { unique: true });
GameplayRiskSignalSchema.index({ status: 1, createdAt: -1 });
export const GameplayRiskSignal = mongoose.model('GameplayRiskSignal', GameplayRiskSignalSchema);

const AdRewardSessionSchema = new Schema({
  sessionId: { type: String, required: true, unique: true },
  playerId: { type: Schema.Types.ObjectId, required: true },
  placement: { type: String, enum: ['bonus_coins'], required: true },
  amount: { type: Number, required: true },
  adUnitId: { type: String, default: '' },
  status: { type: String, enum: ['pending', 'credited', 'expired'], default: 'pending' },
  transactionId: { type: String, default: null },
  expiresAt: { type: Date, required: true },
  creditedAt: Date,
}, { versionKey: false, strict: 'throw', collection: 'ad_reward_sessions', timestamps: true });
AdRewardSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86_400 });
AdRewardSessionSchema.index({ playerId: 1, createdAt: -1 });
AdRewardSessionSchema.index({ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } });
export const AdRewardSession = mongoose.model('AdRewardSession', AdRewardSessionSchema);

const PlayBillingJobSchema = new Schema({
  jobKey: { type: String, required: true, unique: true },
  type: { type: String, enum: ['consume', 'acknowledge'], required: true },
  purchaseId: { type: Schema.Types.ObjectId, required: true, index: true },
  productId: { type: String, required: true },
  tokenHash: { type: String, required: true, select: false },
  encryptedPurchaseToken: { type: String, required: true, select: false },
  status: { type: String, enum: ['pending', 'running', 'complete', 'failed'], default: 'pending', index: true },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now, index: true },
  lockedAt: Date,
  lockOwner: { type: String, default: '' },
  completedAt: Date,
  lastErrorCode: { type: String, default: '' },
}, { timestamps: true, strict: 'throw', collection: 'play_billing_jobs' });
PlayBillingJobSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });
PlayBillingJobSchema.index({ status: 1, lockedAt: 1 });
export const PlayBillingJob = mongoose.model('PlayBillingJob', PlayBillingJobSchema);

const PlayNotificationSchema = new Schema({
  messageId: { type: String, required: true, unique: true },
  notificationType: { type: String, required: true },
  packageName: { type: String, required: true },
  productId: { type: String, default: '' },
  tokenHash: { type: String, default: '', select: false },
  eventTimeMillis: { type: String, default: '' },
  status: { type: String, enum: ['received', 'processed', 'ignored', 'failed'], default: 'received', index: true },
  lastErrorCode: { type: String, default: '' },
  processedAt: Date,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'play_notifications' });
PlayNotificationSchema.index({ createdAt: -1 });
export const PlayNotification = mongoose.model('PlayNotification', PlayNotificationSchema);

const PlayVoidedPurchaseSchema = new Schema({
  eventKey: { type: String, required: true, unique: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  orderId: { type: String, default: '' },
  voidedTimeMillis: { type: String, default: '' },
  voidedReason: { type: Number, default: null },
  status: { type: String, enum: ['unmatched', 'applied'], default: 'unmatched', index: true },
  purchaseId: { type: Schema.Types.ObjectId, default: null },
  amountReversed: { type: Number, default: 0 },
  recoveryShortfall: { type: Number, default: 0 },
  processedAt: Date,
  createdAt: { type: Date, default: Date.now },
}, { versionKey: false, strict: 'throw', collection: 'play_voided_purchases' });
PlayVoidedPurchaseSchema.index({ createdAt: -1 });
export const PlayVoidedPurchase = mongoose.model('PlayVoidedPurchase', PlayVoidedPurchaseSchema);

const PlayReconciliationStateSchema = new Schema({
  key: { type: String, required: true, unique: true },
  cursorTimeMillis: { type: Number, required: true, default: () => Date.now() - 30 * 86_400_000 },
  windowStartTimeMillis: { type: Number, default: 0 },
  windowEndTimeMillis: { type: Number, default: 0 },
  pageToken: { type: String, default: '' },
  lockOwner: { type: String, default: '' },
  lockedUntil: { type: Date, default: null },
}, { versionKey: false, strict: 'throw', collection: 'play_reconciliation_state' });
export const PlayReconciliationState = mongoose.model('PlayReconciliationState', PlayReconciliationStateSchema);

const DatabaseMigrationSchema = new Schema({
  migrationId: { type: String, required: true, unique: true },
  appliedAt: { type: Date, default: Date.now },
  description: { type: String, required: true },
}, { versionKey: false, strict: 'throw', collection: 'database_migrations' });
export const DatabaseMigration = mongoose.model('DatabaseMigration', DatabaseMigrationSchema);
