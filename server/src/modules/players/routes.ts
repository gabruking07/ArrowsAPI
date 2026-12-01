import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Router, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { CoinTransaction, DailyReward, Inventory, PlayerAchievement, RewardClaim, Wallet } from '../../database/models/Economy.js';
import { AnalyticsEvent, Cosmetic, GiveawayParticipant, MigrationRecord, SynchronizationEvent } from '../../database/models/Content.js';
import { Entitlement, Purchase } from '../../database/models/Operations.js';
import { EmailOtpChallenge, Player, PlayerEmailIdentity, PlayerIdentity, PlayerProgress, PlayerRecoveryCode, PlayerSession } from '../../database/models/Player.js';
import { Redemption } from '../../database/models/Content.js';
import { hashPlayerCredential, requirePlayer } from '../../middleware/player.js';
import { deleteFirebasePlayerIdentity, firebasePlayerAuthConfigured, verifyPlayerIdentityToken } from './firebase-auth.js';
import { mergeProgressSnapshot } from './progress.js';

export const playerRouter = Router();
export function emailOtpConfigured() { return Boolean(env.RESEND_API_KEY && env.EMAIL_OTP_FROM); }

const emailOtpRequestSchema = z.object({ email: z.string().trim().email().max(254) }).strict();
const emailOtpVerifySchema = emailOtpRequestSchema.extend({ code: z.string().regex(/^\d{6}$/), platform: z.enum(['android', 'web', 'windows', 'unknown']).default('unknown') }).strict();
const emailOtpLifetimeMs = 10 * 60_000;
const emailOtpCooldownMs = 60_000;
const emailOtpMaxAttempts = 5;
function normalizeEmail(value: string) { return value.trim().toLowerCase(); }
function emailOtpHash(email: string, code: string) { return createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(`${email}\0${code}`).digest('hex'); }
function emailOtpErrorResponse(res: Response, error: unknown) {
  const issue = error as { status?: unknown; code?: unknown; message?: unknown };
  const status = typeof issue?.status === 'number' && issue.status >= 400 && issue.status <= 599 ? issue.status : 500;
  const code = typeof issue?.code === 'string' ? issue.code : 'EMAIL_OTP_ERROR';
  const message = status < 500 || code === 'EMAIL_OTP_UNCONFIGURED'
    ? String(issue.message || 'Email code request could not be completed.')
    : 'Email code service is temporarily unavailable. Check the email sender configuration and try again.';
  return res.status(status).json({ error: { code, message } });
}

async function sendEmailOtp(email: string, action: 'sign-in' | 'link', playerId: mongoose.Types.ObjectId | null) {
  if (!emailOtpConfigured()) throw Object.assign(new Error('Email codes are not configured. Set RESEND_API_KEY and EMAIL_OTP_FROM on the server.'), { status: 503, code: 'EMAIL_OTP_UNCONFIGURED' });
  const now = new Date();
  const recentlySent = await EmailOtpChallenge.exists({ email, createdAt: { $gt: new Date(now.getTime() - emailOtpCooldownMs) }, consumedAt: null });
  if (recentlySent) throw Object.assign(new Error('Wait a minute before requesting another code.'), { status: 429, code: 'EMAIL_OTP_COOLDOWN' });

  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  const challenge = await EmailOtpChallenge.create({ email, codeHash: emailOtpHash(email, code), action, playerId, expiresAt: new Date(now.getTime() + emailOtpLifetimeMs) });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: env.EMAIL_OTP_FROM,
        to: [email],
        subject: 'Your Arrows sign-in code',
        text: `Your Arrows ${action === 'link' ? 'account-linking' : 'sign-in'} code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Email provider rejected the message.');
  } catch {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id });
    throw Object.assign(new Error('Email code could not be sent. Check the verified sender address and try again.'), { status: 502, code: 'EMAIL_OTP_SEND_FAILED' });
  }
}

async function consumeEmailOtp(email: string, code: string, action: 'sign-in' | 'link', playerId?: string) {
  const now = new Date();
  const filter: Record<string, unknown> = { email, action, consumedAt: null, expiresAt: { $gt: now } };
  if (playerId) filter.playerId = new mongoose.Types.ObjectId(playerId);
  const challenge = await EmailOtpChallenge.findOne(filter).sort({ createdAt: -1 }).select('+codeHash');
  if (!challenge || challenge.attempts >= emailOtpMaxAttempts) {
    throw Object.assign(new Error('That code is invalid or expired. Request a new code and try again.'), { status: 400, code: 'EMAIL_OTP_INVALID' });
  }
  const expected = Buffer.from(challenge.codeHash, 'hex');
  const actual = Buffer.from(emailOtpHash(email, code), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    await EmailOtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: challenge.attempts }, { $inc: { attempts: 1 } });
    throw Object.assign(new Error('That code is invalid or expired. Request a new code and try again.'), { status: 400, code: 'EMAIL_OTP_INVALID' });
  }
  const consumed = await EmailOtpChallenge.findOneAndUpdate(
    { _id: challenge._id, consumedAt: null, expiresAt: { $gt: now }, attempts: { $lt: emailOtpMaxAttempts } },
    { $set: { consumedAt: now } },
    { new: true },
  ).lean();
  if (!consumed) throw Object.assign(new Error('That code is invalid or expired. Request a new code and try again.'), { status: 400, code: 'EMAIL_OTP_INVALID' });
  return consumed;
}

const progressSchema = z.object({
  unlockedLevel: z.number().int().min(1).max(100_000),
  completedLevels: z.number().int().min(0).max(100_000),
  totalCleared: z.number().int().min(0).max(10_000_000),
  hints: z.number().int().min(0).max(1_000_000).default(0),
  loginStreakCount: z.number().int().min(0).max(1_000_000).default(0),
  lastLoginClaimDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
  perfectClears: z.number().int().min(0).max(10_000_000).default(0),
  bestStreakAllTime: z.number().int().min(0).max(10_000_000).default(0),
  challengesCompleted: z.number().int().min(0).max(10_000_000).default(0),
  starsByLevel: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
  bestMovesByLevel: z.record(z.string(), z.number().int().min(1).max(100_000)).default({}),
  dailyCompletedDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(5_000).default([]),
  unlockedCosmetics: z.array(z.string().regex(/^[a-z0-9_-]{1,80}$/)).max(500).default([]),
  customLevels: z.array(z.record(z.string(), z.unknown())).max(24).default([]),
  settings: z.object({
    playerName: z.string().trim().min(1).max(32), muted: z.boolean(), musicEnabled: z.boolean(),
    hapticIntensity: z.enum(['light', 'strong', 'off']), theme: z.enum(['light', 'dark', 'system']),
    language: z.enum(['English', 'Hindi', 'Gujarati']), cloudSync: z.boolean(), tutorialSeen: z.boolean(),
    equippedArrowColor: z.string().max(80), equippedBoardStyle: z.string().max(80), equippedBoardTheme: z.string().max(80),
  }).partial().default({}),
  updatedAt: z.string().datetime().optional(),
}).strict();
const guestSchema = z.object({ credential: z.string().regex(/^[A-Za-z0-9_-]{43,64}$/), displayName: z.string().trim().min(1).max(32).default('Player'), platform: z.enum(['android', 'web', 'windows', 'unknown']).default('unknown'), reportedProgress: z.object({ unlockedLevel: z.number().int().min(1).max(100_000), completedLevels: z.number().int().min(0).max(100_000), totalCleared: z.number().int().min(0).max(10_000_000) }).strict().optional() }).strict();
const credentialSchema = z.string().regex(/^[A-Za-z0-9_-]{43,64}$/);
const identityTokenSchema = z.object({ idToken: z.string().min(100).max(8_192), platform: z.enum(['android', 'web', 'windows', 'unknown']).default('unknown') }).strict();
const defaultCosmeticIds = new Set(['classic_ink', 'classic_dots', 'pure_white']);

playerRouter.get('/auth/status', (_req, res) => {
  const phoneConfigured = firebasePlayerAuthConfigured();
  const emailConfigured = emailOtpConfigured();
  res.json({ data: { configured: phoneConfigured || emailConfigured, providers: [...(phoneConfigured ? ['phone'] : []), ...(emailConfigured ? ['email'] : [])], emailOtpConfigured: emailConfigured } });
});

playerRouter.post('/auth/email/request', async (req, res) => {
  const parsed = emailOtpRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
  try { await sendEmailOtp(normalizeEmail(parsed.data.email), 'sign-in', null); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  res.json({ data: { sent: true, expiresInSeconds: 600 } });
});

playerRouter.post('/auth/email/verify', async (req, res) => {
  const parsed = emailOtpVerifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and 6-digit code.' } });
  const email = normalizeEmail(parsed.data.email);
  try { await consumeEmailOtp(email, parsed.data.code, 'sign-in'); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  let emailIdentity = await PlayerEmailIdentity.findOne({ email }).lean();
  const existingFirebaseIdentity = emailIdentity ? null : await PlayerIdentity.findOne({ email }).select('+email').lean();
  let playerId = emailIdentity?.playerId ?? null;
  if (!playerId && existingFirebaseIdentity) {
    playerId = existingFirebaseIdentity.playerId;
    await PlayerEmailIdentity.create({ playerId, email }).catch(async (error: unknown) => {
      if ((error as { code?: number }).code !== 11000) throw error;
      emailIdentity = await PlayerEmailIdentity.findOne({ email }).lean();
      if (!emailIdentity) throw error;
      playerId = emailIdentity.playerId;
    });
  }
  if (!playerId) {
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        emailIdentity = await PlayerEmailIdentity.findOne({ email }).session(dbSession).lean();
        if (emailIdentity) { playerId = emailIdentity.playerId; return; }
        const legacyIdentity = await PlayerIdentity.findOne({ email }).select('+email').session(dbSession).lean();
        if (legacyIdentity) {
          await PlayerEmailIdentity.create([{ playerId: legacyIdentity.playerId, email }], { session: dbSession });
          playerId = legacyIdentity.playerId;
          return;
        }
        const [createdPlayer] = await Player.create([{
          publicId: randomBytes(12).toString('base64url'), accountType: 'linked', platform: parsed.data.platform, lastActiveAt: new Date(),
        }], { session: dbSession });
        if (!createdPlayer) throw new Error('Player account could not be created.');
        await PlayerEmailIdentity.create([{ playerId: createdPlayer._id, email }], { session: dbSession });
        await Wallet.updateOne({ playerId: createdPlayer._id }, { $setOnInsert: { playerId: createdPlayer._id, balance: 0 } }, { upsert: true, session: dbSession });
        playerId = createdPlayer._id;
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      emailIdentity = await PlayerEmailIdentity.findOne({ email }).lean();
      playerId = emailIdentity?.playerId ?? null;
    } finally { await dbSession.endSession(); }
  }
  const player = playerId ? await Player.findById(playerId).lean() : null;
  if (!player || player.status !== 'active') return res.status(403).json({ error: { code: 'PLAYER_ACCOUNT_UNAVAILABLE', message: 'This player account is unavailable.' } });
  const credential = randomBytes(32).toString('base64url');
  const now = new Date();
  await PlayerSession.create({ playerId: player._id, credentialHash: hashPlayerCredential(credential), platform: parsed.data.platform, expiresAt: new Date(now.getTime() + env.PLAYER_TOKEN_TTL_DAYS * 86_400_000), lastActiveAt: now });
  await Player.updateOne({ _id: player._id }, { $set: { lastActiveAt: now, platform: parsed.data.platform, accountType: 'linked' } });
  const [cloud, firebaseIdentity] = await Promise.all([
    playerCloudSnapshot(player._id),
    PlayerIdentity.findOne({ playerId: player._id }).select('+email +phoneNumber').lean(),
  ]);
  res.json({ data: { credential, playerId: player.publicId, providers: [...new Set(['email', ...(firebaseIdentity?.providers ?? [])])], email, phoneNumber: firebaseIdentity?.phoneNumber ?? null, cloud } });
});

playerRouter.post('/auth/email/link/request', requirePlayer, async (req, res) => {
  const parsed = emailOtpRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
  const email = normalizeEmail(parsed.data.email);
  const existingEmail = await PlayerEmailIdentity.findOne({ email }).lean();
  if (existingEmail && String(existingEmail.playerId) !== req.player!.id) {
    return res.status(409).json({ error: { code: 'EMAIL_ALREADY_LINKED', message: 'That email is linked to another player account.' } });
  }
  const existingPlayerEmail = await PlayerEmailIdentity.findOne({ playerId: req.player!.id }).lean();
  if (existingPlayerEmail && existingPlayerEmail.email !== email) {
    return res.status(409).json({ error: { code: 'PLAYER_EMAIL_ALREADY_LINKED', message: 'This player already has a different email linked.' } });
  }
  try { await sendEmailOtp(email, 'link', new mongoose.Types.ObjectId(req.player!.id)); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  res.json({ data: { sent: true, expiresInSeconds: 600 } });
});

playerRouter.post('/auth/email/link/verify', requirePlayer, async (req, res) => {
  const parsed = emailOtpVerifySchema.omit({ platform: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and 6-digit code.' } });
  const email = normalizeEmail(parsed.data.email);
  try { await consumeEmailOtp(email, parsed.data.code, 'link', req.player!.id); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  const existingEmail = await PlayerEmailIdentity.findOne({ email }).lean();
  if (existingEmail && String(existingEmail.playerId) !== req.player!.id) {
    return res.status(409).json({ error: { code: 'EMAIL_ALREADY_LINKED', message: 'That email is linked to another player account.' } });
  }
  const existingPlayerEmail = await PlayerEmailIdentity.findOne({ playerId: req.player!.id }).lean();
  if (existingPlayerEmail && existingPlayerEmail.email !== email) {
    return res.status(409).json({ error: { code: 'PLAYER_EMAIL_ALREADY_LINKED', message: 'This player already has a different email linked.' } });
  }
  if (!existingEmail) await PlayerEmailIdentity.create({ playerId: new mongoose.Types.ObjectId(req.player!.id), email });
  await Player.updateOne({ _id: req.player!.id }, { $set: { accountType: 'linked' } });
  const firebaseIdentity = await PlayerIdentity.findOne({ playerId: req.player!.id }).select('+phoneNumber').lean();
  res.json({ data: { providers: [...new Set(['email', ...(firebaseIdentity?.providers ?? [])])], email, phoneNumber: firebaseIdentity?.phoneNumber ?? null } });
});

async function playerCloudSnapshot(playerId: mongoose.Types.ObjectId | string) {
  const [wallet, savedProgress, inventory, entitlements] = await Promise.all([
    Wallet.findOne({ playerId }).lean(), PlayerProgress.findOne({ playerId }).lean(),
    Inventory.find({ playerId }).lean(), Entitlement.find({ playerId, active: true }).select('entitlement').lean(),
  ]);
  const progress = savedProgress ? {
    unlockedLevel: savedProgress.unlockedLevel,
    completedLevels: savedProgress.completedLevels,
    totalCleared: savedProgress.totalCleared,
    hints: savedProgress.hints,
    loginStreakCount: savedProgress.loginStreakCount,
    lastLoginClaimDate: savedProgress.lastLoginClaimDate,
    perfectClears: savedProgress.perfectClears,
    bestStreakAllTime: savedProgress.bestStreakAllTime,
    challengesCompleted: savedProgress.challengesCompleted,
    starsByLevel: savedProgress.starsByLevel,
    bestMovesByLevel: savedProgress.bestMovesByLevel,
    dailyCompletedDates: savedProgress.dailyCompletedDates,
    unlockedCosmetics: savedProgress.unlockedCosmetics,
    customLevels: savedProgress.customLevels,
    settings: savedProgress.settings,
    clientUpdatedAt: savedProgress.clientUpdatedAt?.toISOString(),
  } : null;
  return {
    progress,
    inventory: inventory.map(({ cosmeticId, status }) => ({ cosmeticId, status })),
    entitlements: entitlements.map(({ entitlement }) => ({ entitlement })),
    wallet: { balance: wallet?.balance ?? 0, authority: 'server' as const },
  };
}

async function recordCosmeticClaims(playerId: mongoose.Types.ObjectId, ids: string[], source: string, session?: mongoose.ClientSession) {
  const uniqueIds = [...new Set(ids)].slice(0, 500);
  if (!uniqueIds.length) return;
  const catalog = await Cosmetic.find({ cosmeticId: { $in: uniqueIds }, coinPrice: 0 }).select('cosmeticId').session(session ?? null).lean();
  const free = new Set([...defaultCosmeticIds, ...catalog.map((item) => item.cosmeticId)]);
  const operations = uniqueIds.map((cosmeticId) => ({
    updateOne: {
      filter: { playerId, cosmeticId },
      update: { $setOnInsert: { playerId, cosmeticId, source: free.has(cosmeticId) ? 'legacy_default' : source, status: free.has(cosmeticId) ? 'verified' as const : 'legacy_pending_review' as const } },
      upsert: true,
    },
  }));
  await Inventory.bulkWrite(operations, session ? { session } : {});
}

playerRouter.post('/guest', async (req, res) => {
  const parsed = guestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Player profile is invalid.' } });
  const { credential, ...input } = parsed.data;
  const credentialHash = hashPlayerCredential(credential);
  const now = new Date();
  const sessionExpiry = new Date(Date.now() + env.PLAYER_TOKEN_TTL_DAYS * 86_400_000);
  const legacy = await Player.findOne({ credentialHash }).select('+credentialHash');
  if (legacy) {
    legacy.displayName = input.displayName; legacy.platform = input.platform; legacy.lastActiveAt = now;
    legacy.credentialExpiresAt = sessionExpiry; await legacy.save();
    await Wallet.updateOne({ playerId: legacy._id }, { $setOnInsert: { playerId: legacy._id, balance: 0 } }, { upsert: true });
    return res.json({ data: { playerId: legacy.publicId, status: legacy.status, accountType: legacy.accountType, serverTime: now.toISOString() } });
  }
  let session = await PlayerSession.findOne({ credentialHash }).select('+credentialHash');
  let player = session ? await Player.findById(session.playerId) : null;
  if (!player) {
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        session = await PlayerSession.findOne({ credentialHash }).session(dbSession);
        if (session) {
          player = await Player.findById(session.playerId).session(dbSession);
          return;
        }
        const [createdPlayer] = await Player.create([{ publicId: randomBytes(12).toString('base64url'), displayName: input.displayName, platform: input.platform, lastActiveAt: now }], { session: dbSession });
        if (!createdPlayer) throw new Error('Player account could not be created.');
        const [createdSession] = await PlayerSession.create([{ playerId: createdPlayer._id, credentialHash, platform: input.platform, expiresAt: sessionExpiry, lastActiveAt: now }], { session: dbSession });
        if (!createdSession) throw new Error('Player session could not be created.');
        await Wallet.updateOne({ playerId: createdPlayer._id }, { $setOnInsert: { playerId: createdPlayer._id, balance: 0 } }, { upsert: true, session: dbSession });
        player = createdPlayer;
        session = createdSession;
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      session = await PlayerSession.findOne({ credentialHash });
      player = session ? await Player.findById(session.playerId) : null;
    } finally { await dbSession.endSession(); }
  }
  if (!player) return res.status(503).json({ error: { code: 'PLAYER_SESSION_UNAVAILABLE', message: 'Player session could not be started.' } });
  if (session) {
    session.expiresAt = sessionExpiry; session.lastActiveAt = now; session.platform = input.platform; await session.save();
  }
  await Player.updateOne({ _id: player._id }, { $set: { displayName: input.displayName, platform: input.platform, lastActiveAt: now } });
  await Wallet.updateOne({ playerId: player._id }, { $setOnInsert: { playerId: player._id, balance: 0 } }, { upsert: true });
  res.json({ data: { playerId: player.publicId, status: player.status, accountType: player.accountType, serverTime: now.toISOString() } });
});

playerRouter.post('/auth/session', async (req, res) => {
  const parsed = identityTokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Sign-in information is invalid.' } });
  const identity = await verifyPlayerIdentityToken(parsed.data.idToken);
  let playerId: mongoose.Types.ObjectId | null = null;
  let existingIdentity = await PlayerIdentity.findOne({ firebaseUid: identity.uid }).lean();
  if (existingIdentity) {
    playerId = existingIdentity.playerId;
    await PlayerIdentity.updateOne({ _id: existingIdentity._id }, { $set: { providers: identity.providers, email: identity.email?.toLowerCase() ?? null, phoneNumber: identity.phoneNumber } });
  } else {
    const transaction = await mongoose.startSession();
    try {
      await transaction.withTransaction(async () => {
        existingIdentity = await PlayerIdentity.findOne({ firebaseUid: identity.uid }).session(transaction).lean();
        if (existingIdentity) {
          playerId = existingIdentity.playerId;
          return;
        }
        const [player] = await Player.create([{
          publicId: randomBytes(12).toString('base64url'),
          displayName: identity.displayName?.trim().slice(0, 32) || 'Player',
          accountType: 'linked',
          platform: parsed.data.platform,
          lastActiveAt: new Date(),
        }], { session: transaction });
        if (!player) throw new Error('Player account could not be created.');
        playerId = player._id;
        await PlayerIdentity.create([{
          playerId: player._id,
          firebaseUid: identity.uid,
          providers: identity.providers,
          email: identity.email?.toLowerCase() ?? null,
          phoneNumber: identity.phoneNumber,
        }], { session: transaction });
        await Wallet.updateOne({ playerId: player._id }, { $setOnInsert: { playerId: player._id, balance: 0 } }, { upsert: true, session: transaction });
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      existingIdentity = await PlayerIdentity.findOne({ firebaseUid: identity.uid }).lean();
      playerId = existingIdentity?.playerId ?? null;
    } finally { await transaction.endSession(); }
  }

  if (!playerId) return res.status(503).json({ error: { code: 'PLAYER_SESSION_UNAVAILABLE', message: 'Player account could not be started.' } });
  const player = await Player.findById(playerId).lean();
  if (!player || player.status !== 'active') return res.status(403).json({ error: { code: 'PLAYER_ACCOUNT_UNAVAILABLE', message: 'This player account is unavailable.' } });
  const credential = randomBytes(32).toString('base64url');
  const now = new Date();
  await PlayerSession.create({
    playerId,
    credentialHash: hashPlayerCredential(credential),
    platform: parsed.data.platform,
    expiresAt: new Date(now.getTime() + env.PLAYER_TOKEN_TTL_DAYS * 86_400_000),
    lastActiveAt: now,
  });
  await Player.updateOne({ _id: playerId }, { $set: { lastActiveAt: now, platform: parsed.data.platform, accountType: 'linked' } });
  const cloud = await playerCloudSnapshot(playerId);
  res.json({ data: { credential, playerId: player.publicId, providers: identity.providers, email: identity.email, phoneNumber: identity.phoneNumber, cloud } });
});

playerRouter.get('/identity', requirePlayer, async (req, res) => {
  const [identity, emailIdentity] = await Promise.all([
    PlayerIdentity.findOne({ playerId: req.player!.id }).select('+email +phoneNumber').lean(),
    PlayerEmailIdentity.findOne({ playerId: req.player!.id }).lean(),
  ]);
  const providers = [...new Set([...(identity?.providers ?? []), ...(emailIdentity ? ['email'] : [])])];
  res.json({ data: { providers, email: emailIdentity?.email ?? identity?.email ?? null, phoneNumber: identity?.phoneNumber ?? null } });
});

playerRouter.post('/identity/link', requirePlayer, async (req, res) => {
  const parsed = identityTokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Account link information is invalid.' } });
  const identity = await verifyPlayerIdentityToken(parsed.data.idToken);
  const playerId = new mongoose.Types.ObjectId(req.player!.id);
  const identityForUser = await PlayerIdentity.findOne({ firebaseUid: identity.uid }).lean();
  if (identityForUser && !identityForUser.playerId.equals(playerId)) {
    return res.status(409).json({ error: { code: 'IDENTITY_ALREADY_LINKED', message: 'This phone account belongs to a different Arrows player. Sign in to that account to continue.' } });
  }
  const identityForPlayer = await PlayerIdentity.findOne({ playerId }).lean();
  if (identityForPlayer && identityForPlayer.firebaseUid !== identity.uid) {
    return res.status(409).json({ error: { code: 'PLAYER_IDENTITY_MISMATCH', message: 'This player is already linked to a different sign-in account. Sign in with that account before adding another method.' } });
  }
  try {
    await PlayerIdentity.updateOne({ firebaseUid: identity.uid }, {
      $set: { playerId, providers: identity.providers, email: identity.email?.toLowerCase() ?? null, phoneNumber: identity.phoneNumber },
      $setOnInsert: { firebaseUid: identity.uid },
    }, { upsert: true, runValidators: true });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      return res.status(409).json({ error: { code: 'IDENTITY_ALREADY_LINKED', message: 'This sign-in account is already linked to another Arrows player.' } });
    }
    throw error;
  }
  await Player.updateOne({ _id: playerId }, { $set: { accountType: 'linked' } });
  res.json({ data: { providers: identity.providers, email: identity.email, phoneNumber: identity.phoneNumber } });
});

playerRouter.get('/me', requirePlayer, async (req, res) => {
  const player = await Player.findById(req.player!.id).select('-credentialHash').lean();
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const [wallet, progress, inventory, entitlements, migration] = await Promise.all([
    Wallet.findOne({ playerId: req.player!.id }).lean(), PlayerProgress.findOne({ playerId: req.player!.id }).lean(),
    Inventory.find({ playerId: req.player!.id }).lean(), Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement grantedAt').lean(),
    MigrationRecord.findOne({ playerId: req.player!.id }).select('-payloadHash').lean(),
  ]);
  res.json({ data: { player, wallet: { balance: wallet?.balance ?? 0, authority: 'server' }, progress, inventory, entitlements, migration } });
});

playerRouter.post('/me/report', requirePlayer, async (req, res) => {
  const parsed = z.object({ unlockedLevel: z.number().int().min(1).max(100_000), completedLevels: z.number().int().min(0).max(100_000), totalCleared: z.number().int().min(0).max(10_000_000) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Progress report is invalid.' } });
  const existing = await PlayerProgress.findOne({ playerId: req.player!.id }).lean();
  await PlayerProgress.updateOne({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id }, $set: { unlockedLevel: Math.max(existing?.unlockedLevel ?? 1, parsed.data.unlockedLevel), completedLevels: Math.max(existing?.completedLevels ?? 0, parsed.data.completedLevels), totalCleared: Math.max(existing?.totalCleared ?? 0, parsed.data.totalCleared), trust: 'client_reported_unverified', syncedAt: new Date() } }, { upsert: true, runValidators: true });
  res.json({ data: { saved: true, verified: false } });
});

const migrationSchema = z.object({
  migrationId: z.literal('legacy-v1'), schemaVersion: z.literal(1),
  sourceKeys: z.array(z.string().max(100)).max(10),
  claimedCoins: z.number().int().min(0).max(1_000_000_000),
  legacyAdsRemoved: z.boolean(),
  unlockedCosmetics: z.array(z.string().regex(/^[a-z0-9_-]{1,80}$/)).max(100),
  progress: progressSchema,
}).strict();

playerRouter.post('/migrate', requirePlayer, async (req, res) => {
  const parsed = migrationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Legacy migration snapshot is invalid.' } });
  const input = parsed.data;
  const payloadHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const prior = await MigrationRecord.findOne({ playerId: req.player!.id, migrationId: input.migrationId }).lean();
  if (prior) {
    if (prior.payloadHash !== payloadHash) return res.status(409).json({ error: { code: 'MIGRATION_ALREADY_CLAIMED', message: 'A different legacy snapshot was already claimed for this account.' } });
    const { payloadHash: _hash, ...safeMigration } = prior;
    return res.json({ data: { migrated: true, duplicate: true, migration: safeMigration, policy: 'legacy_coins_pending_review; paid_entitlements_require_google_play_verification' } });
  }

  const cosmeticDocs = await Cosmetic.find({ cosmeticId: { $in: input.unlockedCosmetics }, coinPrice: 0 }).select('cosmeticId').lean();
  const free = new Set([...defaultCosmeticIds, ...cosmeticDocs.map((item) => item.cosmeticId)]);
  const reviewedIds = input.unlockedCosmetics.filter((id) => !free.has(id));
  const claimedAchievements = [
    ...(input.progress.totalCleared > 0 ? ['progress_total_cleared'] : []),
    ...(input.progress.perfectClears > 0 ? ['progress_perfect_clears'] : []),
    ...(input.progress.challengesCompleted > 0 ? ['progress_challenges_completed'] : []),
  ];
  const session = await mongoose.startSession();
  const playerObjectId = new mongoose.Types.ObjectId(req.player!.id);
  let migration: unknown;
  try {
    await session.withTransaction(async () => {
      const current = await MigrationRecord.findOne({ playerId: req.player!.id, migrationId: input.migrationId }).session(session);
      if (current) { migration = current.toObject(); return; }
      const currentProgress = await PlayerProgress.findOne({ playerId: playerObjectId }).session(session).lean();
      const merged = mergeProgressSnapshot(currentProgress as never, input.progress);
      await PlayerProgress.updateOne({ playerId: req.player!.id }, {
        $setOnInsert: { playerId: playerObjectId },
        $set: { ...merged, trust: 'client_reported_unverified', syncedAt: new Date() },
      }, { upsert: true, session, runValidators: true });
      await recordCosmeticClaims(playerObjectId, input.unlockedCosmetics, 'legacy_migration', session);
      if (claimedAchievements.length) {
        await PlayerAchievement.bulkWrite(claimedAchievements.map((achievementId) => ({ updateOne: { filter: { playerId: playerObjectId, achievementId }, update: { $setOnInsert: { playerId: playerObjectId, achievementId, trust: 'client_reported_unverified' as const } }, upsert: true } })), { session });
      }
      const [created] = await MigrationRecord.create([{
        playerId: req.player!.id, migrationId: input.migrationId, schemaVersion: input.schemaVersion, payloadHash,
        sourceKeys: input.sourceKeys, claimedCoins: input.claimedCoins,
        coinReviewStatus: input.claimedCoins > 0 ? 'review_required' : 'none',
        claimedCosmeticIds: input.unlockedCosmetics, unverifiedCosmeticIds: reviewedIds,
        claimedAchievements, status: input.claimedCoins > 0 || reviewedIds.length > 0 ? 'review_required' : 'accepted',
      }], { session });
      migration = created?.toObject();
    });
  } finally { await session.endSession(); }
  const result = migration as { payloadHash?: string; claimedCoins?: number } | undefined;
  if (result?.payloadHash && result.payloadHash !== payloadHash) return res.status(409).json({ error: { code: 'MIGRATION_ALREADY_CLAIMED', message: 'A different legacy snapshot was already claimed for this account.' } });
  res.json({ data: { migrated: true, duplicate: false, migration: migration ? { ...(migration as Record<string, unknown>), payloadHash: undefined } : null, policy: 'legacy_coins_pending_review; paid_entitlements_require_google_play_verification', legacyAdsRemoved: input.legacyAdsRemoved, paidEntitlementVerified: false } });
});

playerRouter.post('/sync', requirePlayer, async (req, res) => {
  const parsed = z.object({ eventId: z.string().uuid(), progress: progressSchema }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Synchronization event is invalid.' } });
  const input = parsed.data;
  const payloadHash = createHash('sha256').update(JSON.stringify(input.progress)).digest('hex');
  const session = await mongoose.startSession();
  let duplicate = false;
  try {
    await session.withTransaction(async () => {
      const prior = await SynchronizationEvent.findOne({ playerId: req.player!.id, eventId: input.eventId }).session(session);
      if (prior) { duplicate = true; return; }
      const current = await PlayerProgress.findOne({ playerId: req.player!.id }).session(session).lean();
      const merged = mergeProgressSnapshot(current as never, input.progress);
      await PlayerProgress.updateOne({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id }, $set: { ...merged, trust: 'client_reported_unverified', syncedAt: new Date() } }, { upsert: true, session, runValidators: true });
      await recordCosmeticClaims(new mongoose.Types.ObjectId(req.player!.id), input.progress.unlockedCosmetics, 'offline_sync', session);
      await SynchronizationEvent.create([{ playerId: req.player!.id, eventId: input.eventId, eventType: 'progress_snapshot', payloadHash, status: 'accepted' }], { session });
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    duplicate = true;
  } finally { await session.endSession(); }
  const [wallet, progress, inventory, entitlements] = await Promise.all([
    Wallet.findOne({ playerId: req.player!.id }).lean(), PlayerProgress.findOne({ playerId: req.player!.id }).lean(),
    Inventory.find({ playerId: req.player!.id }).lean(), Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement').lean(),
  ]);
  res.json({ data: { synchronized: true, duplicate, progress, wallet: { balance: wallet?.balance ?? 0, authority: 'server' }, inventory, entitlements, conflictPolicy: 'monotonic_progress; latest_preferences; server_wallet_is_authoritative' } });
});

playerRouter.post('/daily-reward/claim', requirePlayer, async (req, res) => {
  const body = z.object({}).strict().safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Daily reward request is invalid.' } });
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const already = await RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today }).lean();
  if (already) {
    const wallet = await Wallet.findOne({ playerId: req.player!.id }).lean();
    return res.json({ data: { claimed: true, duplicate: true, amount: already.amount, streakDay: Number(already.referenceId) || 1, balance: wallet?.balance ?? 0 } });
  }
  const previous = await RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'daily_login' }).sort({ rewardKey: -1 }).lean();
  const yesterday = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  const streakDay = previous?.rewardKey === yesterday ? ((Number(previous.referenceId) || 1) % 7) + 1 : 1;
  const reward = await DailyReward.findOne({ day: streakDay, active: true }).lean();
  if (!reward || reward.coins <= 0) return res.status(503).json({ error: { code: 'REWARD_UNAVAILABLE', message: 'Daily rewards are not configured.' } });
  const session = await mongoose.startSession();
  let duplicate = false;
  try {
    await session.withTransaction(async () => {
      if (await RewardClaim.exists({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today }).session(session)) { duplicate = true; return; }
      const wallet = await Wallet.findOneAndUpdate({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id, balance: 0 } }, { upsert: true, new: true, session });
      const previousBalance = wallet.balance;
      wallet.balance += reward.coins; wallet.updatedAt = now; await wallet.save({ session });
      await CoinTransaction.create([{ playerId: req.player!.id, type: 'reward', amount: reward.coins, previousBalance, updatedBalance: wallet.balance, source: 'daily_login', referenceId: today, idempotencyKey: `daily:${req.player!.id}:${today}` }], { session });
      await RewardClaim.create([{ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today, amount: reward.coins, referenceId: String(streakDay), claimedAt: now }], { session });
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    duplicate = true;
  } finally { await session.endSession(); }
  const [claim, wallet] = await Promise.all([RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today }).lean(), Wallet.findOne({ playerId: req.player!.id }).lean()]);
  if (!claim) return res.status(503).json({ error: { code: 'REWARD_CLAIM_FAILED', message: 'Daily reward could not be saved.' } });
  res.json({ data: { claimed: true, duplicate, amount: claim.amount, streakDay: Number(claim.referenceId) || streakDay, balance: wallet?.balance ?? 0 } });
});

playerRouter.post('/link/recovery-code', requirePlayer, async (req, res) => {
  const code = randomBytes(24).toString('base64url');
  const codeHash = hashPlayerCredential(code);
  const expiresAt = new Date(Date.now() + 3650 * 86_400_000);
  await PlayerRecoveryCode.create({ playerId: req.player!.id, codeHash, expiresAt });
  await Player.updateOne({ _id: req.player!.id }, { $set: { accountType: 'linked' } });
  res.status(201).json({ data: { recoveryCode: code, expiresAt, shownOnce: true, note: 'Store this code safely. It is required to recover this player on another device.' } });
});

playerRouter.post('/recover', async (req, res) => {
  const parsed = z.object({ recoveryCode: z.string().regex(/^[A-Za-z0-9_-]{32,64}$/), credential: credentialSchema, previousCredential: credentialSchema.optional(), platform: z.enum(['android', 'web', 'windows', 'unknown']).default('unknown') }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Recovery information is invalid.' } });
  const codeHash = hashPlayerCredential(parsed.data.recoveryCode);
  const recovery = await PlayerRecoveryCode.findOne({ codeHash, expiresAt: { $gt: new Date() }, revokedAt: null }).select('+codeHash');
  if (!recovery) return res.status(401).json({ error: { code: 'RECOVERY_CODE_INVALID', message: 'The recovery code is invalid or expired.' } });
  const player = await Player.findById(recovery.playerId);
  if (!player || player.status !== 'active') return res.status(401).json({ error: { code: 'PLAYER_SESSION_INVALID', message: 'This account is unavailable.' } });
  try {
    await PlayerSession.create({ playerId: player._id, credentialHash: hashPlayerCredential(parsed.data.credential), platform: parsed.data.platform, expiresAt: new Date(Date.now() + env.PLAYER_TOKEN_TTL_DAYS * 86_400_000) });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return res.status(409).json({ error: { code: 'CREDENTIAL_ALREADY_REGISTERED', message: 'This device credential is already in use.' } });
    throw error;
  }
  if (parsed.data.previousCredential && parsed.data.previousCredential !== parsed.data.credential) {
    const previousHash = hashPlayerCredential(parsed.data.previousCredential);
    await Promise.all([
      PlayerSession.findOneAndUpdate({ credentialHash: previousHash, revokedAt: null }, { $set: { revokedAt: new Date(), expiresAt: new Date() } }),
      Player.updateOne({ credentialHash: previousHash }, { $set: { credentialExpiresAt: new Date() } }),
    ]);
  }
  await Player.updateOne({ _id: player._id }, { $set: { lastActiveAt: new Date(), platform: parsed.data.platform } });
  res.json({ data: { playerId: player.publicId, recovered: true, status: player.status } });
});

playerRouter.post('/me/delete', requirePlayer, async (req, res) => {
  const confirmation = z.object({ confirm: z.literal(true) }).strict().safeParse(req.body);
  if (!confirmation.success) return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Confirm account deletion to continue.' } });
  const playerId = new mongoose.Types.ObjectId(req.player!.id);
  const identity = await PlayerIdentity.findOne({ playerId }).lean();
  if (identity) await deleteFirebasePlayerIdentity(identity.firebaseUid);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Promise.all([
        Player.updateOne({ _id: playerId }, { $set: { status: 'deleted', deletedAt: new Date(), displayName: 'Deleted player' }, $unset: { credentialHash: 1, credentialExpiresAt: 1 } }, { session }),
        PlayerSession.deleteMany({ playerId }, { session }), PlayerRecoveryCode.deleteMany({ playerId }, { session }),
        PlayerIdentity.deleteMany({ playerId }, { session }), PlayerEmailIdentity.deleteMany({ playerId }, { session }),
        PlayerProgress.deleteMany({ playerId }, { session }), Wallet.deleteMany({ playerId }, { session }), CoinTransaction.deleteMany({ playerId }, { session }),
        Inventory.deleteMany({ playerId }, { session }), Purchase.deleteMany({ playerId }, { session }), Entitlement.deleteMany({ playerId }, { session }),
        Redemption.deleteMany({ playerId }, { session }), MigrationRecord.deleteMany({ playerId }, { session }), SynchronizationEvent.deleteMany({ playerId }, { session }),
        PlayerAchievement.deleteMany({ playerId }, { session }), RewardClaim.deleteMany({ playerId }, { session }),
        AnalyticsEvent.deleteMany({ playerId }, { session }), GiveawayParticipant.deleteMany({ playerId }, { session }),
      ]);
    });
  } finally { await session.endSession(); }
  res.json({ data: { deleted: true } });
});
