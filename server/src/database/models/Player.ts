import mongoose, { Schema } from 'mongoose';

const PlayerSchema = new Schema({
  publicId: { type: String, required: true, unique: true, index: true },
  // Kept optional for backwards compatibility with early API deployments. New
  // credentials live in player_sessions and are never returned by player APIs.
  credentialHash: { type: String, unique: true, sparse: true, select: false },
  credentialExpiresAt: Date,
  displayName: { type: String, default: 'Player', maxlength: 32 },
  accountType: { type: String, enum: ['guest', 'linked'], default: 'guest', index: true },
  status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active', index: true },
  platform: { type: String, enum: ['android', 'web', 'windows', 'unknown'], default: 'unknown' },
  lastActiveAt: { type: Date, default: Date.now, index: true },
  deletedAt: Date,
}, { timestamps: true, strict: 'throw', collection: 'players' });
PlayerSchema.index({ lastActiveAt: -1 });
export const Player = mongoose.model('Player', PlayerSchema);

const SessionSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, index: true },
  credentialHash: { type: String, required: true, unique: true, select: false },
  platform: { type: String, enum: ['android', 'web', 'windows', 'unknown'], default: 'unknown' },
  createdAt: { type: Date, default: Date.now },
  lastActiveAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
}, { versionKey: false, strict: 'throw', collection: 'player_sessions' });
SessionSchema.index({ playerId:  1, lastActiveAt: -1 });
SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const PlayerSession = mongoose.model('PlayerSession', SessionSchema);

// Read-only compatibility mapping for provider-linked accounts created by older releases.
// New identities are stored in PlayerEmailIdentity / PlayerPhoneIdentity.
const LegacyPlayerIdentitySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  email: { type: String, default: null, select: false },
  phoneNumber: { type: String, default: null, select: false },
}, { timestamps: true, strict: false, collection: 'player_identities' });
export const LegacyPlayerIdentity = mongoose.model('LegacyPlayerIdentity', LegacyPlayerIdentitySchema);

const PlayerPhoneIdentitySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  phoneNumber: { type: String, required: true, unique: true, trim: true, select: false },
}, { timestamps: true, strict: 'throw', collection: 'player_phone_identities' });
export const PlayerPhoneIdentity = mongoose.model('PlayerPhoneIdentity', PlayerPhoneIdentitySchema);

const PlayerEmailIdentitySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
}, { timestamps: true, strict: 'throw', collection: 'player_email_identities' });
export const PlayerEmailIdentity = mongoose.model('PlayerEmailIdentity', PlayerEmailIdentitySchema);

const PlayerGoogleIdentitySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  googleSub: { type: String, required: true, unique: true, trim: true, maxlength: 255 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
}, { timestamps: true, strict: 'throw', collection: 'player_google_identities' });
export const PlayerGoogleIdentity = mongoose.model('PlayerGoogleIdentity', PlayerGoogleIdentitySchema);

const EmailOtpChallengeSchema = new Schema({
  email: { type: String, required: true, lowercase: true, trim: true, index: true },
  codeHash: { type: String, required: true, select: false },
  action: { type: String, enum: ['sign-in', 'link'], required: true },
  playerId: { type: Schema.Types.ObjectId, default: null },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
}, { timestamps: true, strict: 'throw', collection: 'player_email_otp_challenges' });
EmailOtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
EmailOtpChallengeSchema.index({ email: 1, createdAt: -1 });
export const EmailOtpChallenge = mongoose.model('EmailOtpChallenge', EmailOtpChallengeSchema);

const PhoneOtpChallengeSchema = new Schema({
  phoneNumber: { type: String, required: true, trim: true, index: true },
  codeHash: { type: String, required: true, select: false },
  action: { type: String, enum: ['sign-in', 'link'], required: true },
  playerId: { type: Schema.Types.ObjectId, default: null },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date, default: null },
}, { timestamps: true, strict: 'throw', collection: 'player_phone_otp_challenges' });
PhoneOtpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
PhoneOtpChallengeSchema.index({ phoneNumber: 1, createdAt: -1 });
export const PhoneOtpChallenge = mongoose.model('PhoneOtpChallenge', PhoneOtpChallengeSchema);

const RecoverySchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, index: true },
  codeHash: { type: String, required: true, unique: true, select: false },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
}, { versionKey: false, strict: 'throw', collection: 'player_recovery_codes' });
RecoverySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const PlayerRecoveryCode = mongoose.model('PlayerRecoveryCode', RecoverySchema);

const ProgressSchema = new Schema({
  playerId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
  unlockedLevel: { type: Number, min: 1, max: 100_000, default: 1 },
  completedLevels: { type: Number, min: 0, default: 0 },
  totalCleared: { type: Number, min: 0, default: 0 },
  hints: { type: Number, min: 0, default: 0 },
  loginStreakCount: { type: Number, min: 0, default: 0 },
  lastLoginClaimDate: { type: String, default: null },
  perfectClears: { type: Number, min: 0, default: 0 },
  bestStreakAllTime: { type: Number, min: 0, default: 0 },
  challengesCompleted: { type: Number, min: 0, default: 0 },
  starsByLevel: { type: Schema.Types.Mixed, default: {} },
  bestMovesByLevel: { type: Schema.Types.Mixed, default: {} },
  dailyCompletedDates: { type: [String], default: [] },
  unlockedCosmetics: { type: [String], default: [] },
  customLevels: { type: [Schema.Types.Mixed], default: [] },
  settings: { type: Schema.Types.Mixed, default: {} },
  trust: { type: String, enum: ['client_reported_unverified', 'server_verified'], default: 'client_reported_unverified' },
  clientUpdatedAt: Date,
  syncedAt: { type: Date, default: Date.now },
}, { timestamps: true, strict: 'throw', collection: 'player_progress' });
ProgressSchema.index({ totalCleared: -1 });
export const PlayerProgress = mongoose.model('PlayerProgress', ProgressSchema);
