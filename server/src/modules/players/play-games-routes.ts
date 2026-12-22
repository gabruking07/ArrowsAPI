import { Router, type Request, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import { RecordSession } from '../../database/record-store.js';
import { recordId } from '../../database/record-schema.js';
import { getAppCheck } from 'firebase-admin/app-check';
import { getAuth } from 'firebase-admin/auth';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { LegacyPlayerIdentity, Player, PlayerEmailIdentity } from '../../database/models/Player.js';
import { Wallet } from '../../database/models/Economy.js';
import { requirePlayer } from '../../middleware/player.js';
import { deletePlayGamesIdentity, finishPlayGamesPlayer, IdentityConflict, readIdentityLink, reservePlayGamesPlayer, writeIdentityLink, type LegacyIdentityLink, type VerifiedPlayGamesPlayer } from './play-games-identity.js';
import { playGamesConfiguration as configuration, playGamesFirebase as firebase, playGamesIdentityStore as identityStore } from './play-games-firebase.js';
import { consumeEmailOtp, emailOtpErrorResponse, normalizeEmail, openPlayerSession, sendEmailOtp } from './routes.js';

const codeSchema = z.object({ code: z.string().trim().min(12).max(4096) }).strict();
const deviceIdSchema = z.string().uuid();
const linkSchema = codeSchema.extend({ deviceId: deviceIdSchema.optional() });
const sessionSchema = codeSchema.extend({ deviceId: deviceIdSchema, create: z.boolean().default(false) });
const recoverySchema = codeSchema.extend({ email: z.string().trim().email().max(254) });
const recoveryVerifySchema = recoverySchema.extend({ recoveryCode: z.string().regex(/^\d{6}$/), deviceId: deviceIdSchema });
const verificationSchema = z.object({
  kind: z.literal('games#applicationVerifyResponse'),
  player_id: z.string().min(1).max(256),
  alternate_player_id: z.string().max(256).optional(),
});

export const playGamesRouter = Router();

playGamesRouter.get('/status', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ data: { enabled: Boolean(firebase), gameplaySignIn: Boolean(firebase) } });
});

playGamesRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!firebase || !configuration) return res.status(404).json({ error: { code: 'PLAY_GAMES_DISABLED', message: 'Play Games sign-in is unavailable.' } });
  next();
});

async function verifyProfile(req: Request, res: Response, code: string): Promise<VerifiedPlayGamesPlayer | null> {
  const token = req.get('X-Firebase-AppCheck');
  const decoded = token ? await getAppCheck(firebase!).verifyToken(token).catch(() => null) : null;
  if (!decoded || decoded.appId !== configuration!.androidFirebaseAppId) {
    res.status(401).json({ error: { code: 'APP_CHECK_REQUIRED', message: 'The game installation could not be verified.' } });
    return null;
  }

  const { applicationId, clientId, clientSecret } = configuration!;
  const oauth = new OAuth2Client({ clientId, clientSecret, redirectUri: '' });
  try {
    const { tokens } = await oauth.getToken({ code, redirect_uri: '' });
    if (!tokens.access_token) throw new Error('Missing access token.');
    const response = await fetch('https://games.googleapis.com/games/v1/applications/' + applicationId + '/verify', {
      headers: { authorization: 'Bearer ' + tokens.access_token },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429 || response.status >= 500) {
      res.status(503).json({ error: { code: 'PLAY_GAMES_UNAVAILABLE', message: 'Play Games is temporarily unavailable.' } });
      return null;
    }
    if (!response.ok) throw new Error('Invalid Play Games token.');
    const verified = verificationSchema.parse(await response.json());
    return { applicationId, playerId: verified.player_id, alternatePlayerId: verified.alternate_player_id };
  } catch {
    res.status(401).json({ error: { code: 'PLAY_GAMES_VERIFICATION_FAILED', message: 'Play Games could not verify the profile. Request a new authorization code.' } });
    return null;
  }
}

function invalidProof(res: Response) {
  return res.status(400).json({ error: { code: 'PLAY_GAMES_REQUEST_INVALID', message: 'The Play Games sign-in request was incomplete. Try again.' } });
}

function unavailableAccount(res: Response) {
  return res.status(403).json({ error: { code: 'PLAYER_ACCOUNT_UNAVAILABLE', message: 'The linked account is unavailable.' } });
}

function identityError(res: Response, error: unknown) {
  if (!(error instanceof IdentityConflict)) throw error;
  return res.status(409).json({ error: { code: 'PLAY_GAMES_IDENTITY_CONFLICT', message: error.message } });
}

async function gameplaySession(res: Response, link: LegacyIdentityLink, deviceId: string) {
  const player = await Player.findOne({ _id: link.legacyPlayerId, accountType: 'linked', status: 'active' }).select('publicId').lean();
  if (!player) return unavailableAccount(res);
  const session = await openPlayerSession(player, 'android', deviceId);
  return res.json({ data: { ...session, uid: link.uid, providers: ['play-games'], email: null } });
}

async function provisionPlayer(link: LegacyIdentityLink) {
  const session = new RecordSession();
  try {
    await session.withTransaction(async () => {
      const id = link.legacyPlayerId;
      const player = await Player.findById(id).select('status').session(session).lean();
      if (player) return;
      await Player.create([{ _id: id, publicId: randomBytes(12).toString('base64url'), platform: 'android' }], { session });
      await Wallet.updateOne({ playerId: id }, { $setOnInsert: { playerId: id, balance: 0 } }, { upsert: true, session });
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000 || !await Player.exists({ _id: link.legacyPlayerId })) throw error;
  } finally { await session.endSession(); }
  if (link.pendingPlayerCreation) {
    const { firestore, namespace } = identityStore();
    await finishPlayGamesPlayer(firestore, link, namespace);
  }
}

playGamesRouter.post('/link', requirePlayer, async (req, res) => {
  const parsed = linkSchema.safeParse(req.body);
  if (!parsed.success) return invalidProof(res);
  const profile = await verifyProfile(req, res, parsed.data.code);
  if (!profile) return;
  try {
    const { firestore, namespace } = identityStore();
    const link = await writeIdentityLink(firestore, profile, req.player!.id, namespace);
    if (parsed.data.deviceId) return await gameplaySession(res, link, parsed.data.deviceId);
    res.json({ data: { uid: link.uid, playerId: req.player!.publicId } });
  } catch (error) { return identityError(res, error); }
});

playGamesRouter.post('/session', async (req, res) => {
  const parsed = sessionSchema.safeParse(req.body);
  if (!parsed.success) return invalidProof(res);
  const profile = await verifyProfile(req, res, parsed.data.code);
  if (!profile) return;
  try {
    const { firestore, namespace } = identityStore();
    let link = await readIdentityLink(firestore, profile, namespace);
    const player = link ? await Player.findById(link.legacyPlayerId).select('status').lean() : null;
    if (link && player?.status === 'deleted') {
      await deletePlayGamesIdentity(firestore, link.legacyPlayerId, namespace);
      link = null;
    }
    if (!link && parsed.data.create) link = await reservePlayGamesPlayer(firestore, profile, recordId(), namespace);
    if (!link || (!player && !link.pendingPlayerCreation && !parsed.data.create)) {
      return res.status(409).json({ error: { code: 'PLAY_GAMES_SETUP_REQUIRED', message: 'Recover an existing save or create a new player for this Play Games profile.' } });
    }
    if (link.pendingPlayerCreation || !player) await provisionPlayer(link);
    return await gameplaySession(res, link, parsed.data.deviceId);
  } catch (error) { return identityError(res, error); }
});

function recoveryProfile(profile: VerifiedPlayGamesPlayer) {
  return JSON.stringify([profile.applicationId, profile.playerId]);
}

async function findRecoveryPlayer(email: string) {
  const identity = await PlayerEmailIdentity.findOne({ email }).lean() ?? await LegacyPlayerIdentity.findOne({ email }).lean();
  return identity && await Player.exists({ _id: identity.playerId, status: 'active', accountType: 'linked' }) ? identity.playerId : null;
}

playGamesRouter.post('/recovery/request', async (req, res) => {
  const parsed = recoverySchema.safeParse(req.body);
  if (!parsed.success) return invalidProof(res);
  const profile = await verifyProfile(req, res, parsed.data.code);
  if (!profile) return;
  const email = normalizeEmail(parsed.data.email);
  const playerId = await findRecoveryPlayer(email);
  if (!playerId) return res.json({ data: { sent: true } });
  try { await sendEmailOtp(email, 'play-games-recovery', playerId, recoveryProfile(profile)); }
  catch (error) {
    if ((error as { code?: string }).code !== 'EMAIL_OTP_COOLDOWN') return emailOtpErrorResponse(res, error);
  }
  res.json({ data: { sent: true } });
});

playGamesRouter.post('/recovery/verify', async (req, res) => {
  const parsed = recoveryVerifySchema.safeParse(req.body);
  if (!parsed.success) return invalidProof(res);
  const profile = await verifyProfile(req, res, parsed.data.code);
  if (!profile) return;
  const email = normalizeEmail(parsed.data.email);
  const playerId = await findRecoveryPlayer(email);
  if (!playerId) return res.status(400).json({ error: { code: 'EMAIL_OTP_INVALID', message: 'The recovery code is invalid or expired.' } });
  try { await consumeEmailOtp(email, parsed.data.recoveryCode, 'play-games-recovery', String(playerId), recoveryProfile(profile)); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  try {
    const { firestore, namespace } = identityStore();
    const link = await writeIdentityLink(firestore, profile, String(playerId), namespace);
    return await gameplaySession(res, link, parsed.data.deviceId);
  } catch (error) { return identityError(res, error); }
});

playGamesRouter.post('/restore', async (req, res) => {
  if (!env.ARROWS_PLAY_GAMES_PILOT) return res.status(404).json({ error: { code: 'PLAY_GAMES_DISABLED', message: 'The Firebase identity pilot is unavailable.' } });
  const parsed = codeSchema.safeParse(req.body);
  if (!parsed.success) return invalidProof(res);
  const profile = await verifyProfile(req, res, parsed.data.code);
  if (!profile) return;
  try {
    const { firestore, namespace } = identityStore();
    const link = await readIdentityLink(firestore, profile, namespace);
    if (!link) {
      return res.status(409).json({ error: { code: 'LEGACY_OWNERSHIP_REQUIRED', message: 'Verify the existing game account before linking this Play Games profile.' } });
    }
    const player = await Player.findOne({ _id: link.legacyPlayerId, accountType: 'linked', status: 'active' }).select('publicId').lean();
    if (!player) {
      return res.status(403).json({ error: { code: 'PLAYER_ACCOUNT_UNAVAILABLE', message: 'The linked account is unavailable.' } });
    }
    const customToken = await getAuth(firebase!).createCustomToken(link.uid, { arrowsMigrationPilot: true });
    res.json({ data: { uid: link.uid, playerId: player.publicId, customToken } });
  } catch (error) { return identityError(res, error); }
});
