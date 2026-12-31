import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler, type Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { DailyReward, Inventory, PlayerAchievement, RewardClaim, Wallet } from '../../database/models/Economy.js';
import { AnalyticsConsent, AnalyticsEvent, Cosmetic, Giveaway, GiveawayParticipant, MigrationRecord, SynchronizationEvent } from '../../database/models/Content.js';
import { AdRewardSession, Entitlement, GameplayCompletion, GameplayRiskSignal, VerifiedProgress } from '../../database/models/Operations.js';
import { EmailOtpChallenge, EmailOtpCooldown, LegacyPlayerIdentity, Player, PlayerEmailIdentity, PlayerProgress, PlayerSession } from '../../database/models/Player.js';
import { hashPlayerCredential, isTrustedBrowserOrigin, requirePlayer } from '../../middleware/player.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';
import { buildPlayerCloudSnapshot } from './cloud-snapshot.js';
import { mergeProgressSnapshot } from './progress.js';

export const playerRouter = Router();
export function emailOtpConfigured() { return Boolean(env.RESEND_API_KEY && env.EMAIL_OTP_FROM); }
function playGamesConfigured() { return Boolean(env.PLAY_GAMES_WEB_CLIENT_ID && env.PLAY_GAMES_WEB_CLIENT_SECRET); }

async function verifyPlayGamesServerCode(code: string) {
  if (!playGamesConfigured()) throw Object.assign(new Error('Google Play Games sign-in is not configured on the game server.'), { status: 503, code: 'PLAY_GAMES_UNCONFIGURED' });
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: env.PLAY_GAMES_WEB_CLIENT_ID!, client_secret: env.PLAY_GAMES_WEB_CLIENT_SECRET!, grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw Object.assign(new Error('Google Play Games could not verify this sign-in. Try again.'), { status: 401, code: 'PLAY_GAMES_CODE_INVALID' });
  const tokens = await response.json() as { access_token?: string };
  if (!tokens.access_token) throw Object.assign(new Error('Google Play Games did not return an access token.'), { status: 401, code: 'PLAY_GAMES_CODE_INVALID' });
  const playerResponse = await fetch('https://www.googleapis.com/games/v1/players/me', { headers: { authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(8_000) });
  if (!playerResponse.ok) throw Object.assign(new Error('Google Play Games could not verify this player profile.'), { status: 401, code: 'PLAY_GAMES_PLAYER_INVALID' });
  const player = await playerResponse.json() as { playerId?: string; displayName?: string };
  if (!player.playerId) throw Object.assign(new Error('Google Play Games did not return a player profile.'), { status: 401, code: 'PLAY_GAMES_PLAYER_INVALID' });
  return { playerId: player.playerId, displayName: (player.displayName || 'Player').trim().slice(0, 32) || 'Player' };
}

const emailOtpRequestSchema = z.object({ email: z.string().trim().email().max(254) }).strict();
const emailOtpVerifySchema = emailOtpRequestSchema.extend({ code: z.string().regex(/^\d{6}$/), platform: z.enum(['android', 'web', 'windows', 'unknown']).default('unknown'), deviceId: z.string().uuid().optional() }).strict();
const playGamesSessionSchema = z.object({ code: z.string().min(8).max(4096), deviceId: z.string().uuid().optional(), create: z.boolean().default(false) }).strict();
const playGamesLinkSchema = z.object({ code: z.string().min(8).max(4096), deviceId: z.string().uuid().optional() }).strict();
const playGamesRecoveryRequestSchema = z.object({ code: z.string().min(8).max(4096), email: z.string().trim().email().max(254) }).strict();
const playGamesRecoveryVerifySchema = playGamesRecoveryRequestSchema.extend({ recoveryCode: z.string().regex(/^\d{6}$/), deviceId: z.string().uuid().optional() }).strict();
const emailOtpLifetimeMs = 10 * 60_000;
const emailOtpCooldownMs = 60_000;
const emailOtpMaxAttempts = 5;
export function normalizeEmail(value: string) { return value.trim().toLowerCase(); }
function emailOtpHash(email: string, code: string) { return createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(`${email}\0${code}`).digest('hex'); }
export function emailOtpErrorResponse(res: Response, error: unknown) {
  const issue = error as { status?: unknown; code?: unknown; message?: unknown };
  const status = typeof issue?.status === 'number' && issue.status >= 400 && issue.status <= 599 ? issue.status : 500;
  const code = typeof issue?.code === 'string' ? issue.code : 'EMAIL_OTP_ERROR';
  const message = status < 500 || code === 'EMAIL_OTP_UNCONFIGURED'
    ? String(issue.message || 'Email code request could not be completed.')
    : 'Email code service is temporarily unavailable. Check the email sender configuration and try again.';
  return res.status(status).json({ error: { code, message } });
}

function buildEmailOtpMessage(code: string, action: 'sign-in' | 'link') {
  const isLink = action === 'link';
  const heading = isLink ? 'Verify your email' : 'Verify your sign-in';
  const intro = isLink
    ? 'Enter this verification code to securely link this email address to your Arrows account.'
    : 'You’re one step away from your next challenge. Enter the verification code below to securely sign in to your account.';
  const codeCells = code.split('').map((digit) => `<td align="center" valign="middle" width="44" height="52" style="width:44px;height:52px;padding:0;background:#eef0ff;border-radius:8px;color:#4f46e5;font-family:Arial,Helvetica,sans-serif;font-size:22px;font-weight:700;">${digit}</td>`).join('<td width="4" style="width:4px;font-size:0;line-height:0;">&nbsp;</td>');
  const subject = isLink ? 'Your Arrows Logic Escape email verification code' : 'Your Arrows Logic Escape verification code';
  const text = `${heading}\n\n${intro}\n\n${code}\n\nThis code expires in 10 minutes. Never share your verification code. If you did not request it, you can safely ignore this email.\n\nArrows Logic Escape\nPowered by KenoraTech\nSupport: support@kenoratech.com\nhttps://www.kenoratech.com`;
  const html = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
  <body style="margin:0;padding:24px 12px;background:#0d0d0d;font-family:Arial,Helvetica,sans-serif;color:#111827;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${heading} — your Arrows Logic Escape verification code is ready.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
      <tr><td align="center">
        <table role="presentation" width="552" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:552px;border-collapse:separate;background:#f1f3f7;border-radius:12px;padding:11px;">
          <tr><td align="center" style="background:#0b0e25;border-radius:11px;padding:23px 16px 19px;color:#ffffff;">
            <table role="presentation" align="center" width="66" cellpadding="0" cellspacing="0" border="0" style="width:66px;max-width:66px;table-layout:fixed;border-collapse:collapse;margin:0 auto;">
              <tr>
                <td align="center" valign="middle" width="22" height="40" style="width:22px;height:40px;padding:0;color:#685cff;font-family:Arial,Helvetica,sans-serif;font-size:28px;line-height:40px;font-weight:700;letter-spacing:0;">&#8592;</td>
                <td align="center" valign="middle" width="22" height="40" style="width:22px;height:40px;padding:0;color:#25b7ff;font-family:Arial,Helvetica,sans-serif;font-size:28px;line-height:40px;font-weight:700;letter-spacing:0;">&#8593;</td>
                <td align="center" valign="middle" width="22" height="40" style="width:22px;height:40px;padding:0;color:#8a45ff;font-family:Arial,Helvetica,sans-serif;font-size:28px;line-height:40px;font-weight:700;letter-spacing:0;">&#8594;</td>
              </tr>
            </table>
            <div style="margin-top:7px;font-size:18px;line-height:24px;font-weight:700;">ARROWS</div>
            <div style="margin-top:5px;font-size:10px;line-height:16px;letter-spacing:.5px;">LOGIC ESCAPE</div>
            <div style="margin-top:5px;color:#b7c6ff;font-size:10px;line-height:15px;">THINK. UNBLOCK. ESCAPE.</div>
          </td></tr>
          <tr><td style="padding-top:7px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:#ffffff;border-radius:11px;">
              <tr><td align="center" style="padding:20px 15px 8px;font-size:17px;line-height:24px;font-weight:700;color:#101828;">${heading}</td></tr>
              <tr><td align="center" style="padding:4px 20px 13px;font-size:13px;line-height:20px;color:#596579;">${intro}</td></tr>
              <tr><td align="center" style="padding:0 8px 14px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>${codeCells}</tr></table>
              </td></tr>
              <tr><td align="center" style="padding:0 10px 22px;font-size:12px;line-height:18px;color:#62708a;">&#9432; This code expires in 10 minutes.</td></tr>
              <tr><td style="padding:0 14px;"><div style="height:1px;background:#e1e4e8;font-size:0;line-height:0;">&nbsp;</div></td></tr>
              <tr><td style="padding:18px 15px 16px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                  <tr>
                    <td width="24" valign="top" style="width:24px;padding-top:1px;color:#5750ff;font-size:17px;line-height:20px;">&#10003;</td>
                    <td valign="top" style="font-size:12px;line-height:19px;color:#172033;"><strong>Keep your account secure</strong><br><span style="color:#667085;font-size:11px;">Never share your verification code. If you didn’t request this code, you can safely ignore this email.</span></td>
                  </tr>
                </table>
              </td></tr>
            </table>
          </td></tr>
          <tr><td align="center" style="padding:17px 10px 10px;color:#19233a;font-size:12px;line-height:20px;">
            <strong>Powered by KenoraTech</strong><br>
            <a href="mailto:support@kenoratech.com" style="color:#5145cd;text-decoration:none;">Support</a><span style="color:#8590a3;"> &middot; Privacy Policy &middot; </span><a href="https://www.kenoratech.com" style="color:#5145cd;text-decoration:none;">Website</a><br>
            <span style="color:#73809a;font-size:11px;">&copy; ${new Date().getFullYear()} KenoraTech. All rights reserved.</span>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return { subject, text, html };
}

export async function sendEmailOtp(email: string, action: 'sign-in' | 'link', playerId: mongoose.Types.ObjectId | null) {
  if (!emailOtpConfigured()) throw Object.assign(new Error('Email codes are not configured. Set RESEND_API_KEY and EMAIL_OTP_FROM on the server.'), { status: 503, code: 'EMAIL_OTP_UNCONFIGURED' });
  const now = new Date();
  const cooldownKey = hashPlayerCredential(`email-otp:${action}:${email}`);
  try {
    await EmailOtpCooldown.findOneAndUpdate({ key: cooldownKey, expiresAt: { $lte: now } }, { $set: { key: cooldownKey, expiresAt: new Date(now.getTime() + emailOtpCooldownMs) } }, { upsert: true, new: true });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw Object.assign(new Error('Wait a minute before requesting another code.'), { status: 429, code: 'EMAIL_OTP_COOLDOWN' });
    throw error;
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  const challenge = await EmailOtpChallenge.create({ email, codeHash: emailOtpHash(email, code), action, playerId, expiresAt: new Date(now.getTime() + emailOtpLifetimeMs) });
  const message = buildEmailOtpMessage(code, action);
  const configuredFrom = env.EMAIL_OTP_FROM!;
  const from = configuredFrom.includes('<') ? configuredFrom : `Arrows Logic Escape <${configuredFrom}>`;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error('Email provider rejected the message.');
  } catch {
    await EmailOtpChallenge.deleteOne({ _id: challenge._id });
    throw Object.assign(new Error('Email code could not be sent. Check the verified sender address and try again.'), { status: 502, code: 'EMAIL_OTP_SEND_FAILED' });
  }
}

export async function consumeEmailOtp(email: string, code: string, action: 'sign-in' | 'link', playerId?: string) {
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
    await EmailOtpChallenge.updateOne({ _id: challenge._id, consumedAt: null, attempts: { $lt: emailOtpMaxAttempts } }, { $inc: { attempts: 1 } });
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

async function loadLinkedIdentity(playerId: mongoose.Types.ObjectId | string) {
  const [emailIdentity, legacyIdentity, player] = await Promise.all([
    PlayerEmailIdentity.findOne({ playerId }).lean(),
    LegacyPlayerIdentity.findOne({ playerId }).select('+email').lean(),
    Player.findById(playerId).select('+playGamesPlayerId').lean(),
  ]);
  const email = emailIdentity?.email ?? legacyIdentity?.email ?? null;
  return { providers: [...(player?.playGamesPlayerId ? ['play-games'] : []), ...(email ? ['email'] : [])], email };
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
const credentialSchema = z.string().regex(/^[A-Za-z0-9_-]{43,64}$/);
const defaultCosmeticIds = new Set(['classic_ink', 'classic_dots', 'pure_white']);
const browserCookieOptions = { httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: env.NODE_ENV === 'production' ? 'none' as const : 'lax' as const, path: '/api/v1' };
const requireEmailSignInEnabled: RequestHandler = (_req, res, next) => {
  if (!env.ARROWS_EMAIL_SIGN_IN_ENABLED) {
    return res.status(410).json({ error: { code: 'EMAIL_SIGN_IN_DISABLED', message: 'Use Play Games to sign in to Arrows.' } });
  }
  next();
};

playerRouter.get('/auth/status', (_req, res) => {
  const emailConfigured = emailOtpConfigured();
  const providers: string[] = [];
  const emailSignInEnabled = env.ARROWS_EMAIL_SIGN_IN_ENABLED && emailConfigured;
  if (playGamesConfigured()) providers.push('play-games');
  if (emailSignInEnabled) providers.push('email');
  res.json({ data: { configured: providers.length > 0, providers, playGamesConfigured: playGamesConfigured(), emailOtpConfigured: emailConfigured, emailSignInEnabled } });
});
playerRouter.post('/auth/play-games/session', async (req, res) => {
  const parsed = playGamesSessionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Play Games sign-in request is invalid.' } });
  try {
    const identity = await verifyPlayGamesServerCode(parsed.data.code);
    let player = await Player.findOne({ playGamesPlayerId: identity.playerId }).select('+playGamesPlayerId');
    if (!player && !parsed.data.create) return res.status(404).json({ error: { code: 'PLAY_GAMES_SETUP_REQUIRED', message: 'No Arrows account is linked to this Play Games profile yet.' } });
    if (!player) {
      try {
        const dbSession = await mongoose.startSession();
        try {
          await dbSession.withTransaction(async () => {
            player = await Player.findOne({ playGamesPlayerId: identity.playerId }).session(dbSession).select('+playGamesPlayerId');
            if (player) return;
            const [created] = await Player.create([{ publicId: randomBytes(12).toString('base64url'), displayName: identity.displayName, playGamesPlayerId: identity.playerId, accountType: 'linked', platform: 'android', lastActiveAt: new Date() }], { session: dbSession });
            if (!created) throw new Error('Player account could not be created.');
            player = created;
            await Wallet.updateOne({ playerId: created._id }, { $setOnInsert: { playerId: created._id, balance: 0 } }, { upsert: true, session: dbSession });
          });
        } finally { await dbSession.endSession(); }
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        player = await Player.findOne({ playGamesPlayerId: identity.playerId }).select('+playGamesPlayerId');
      }
    }
    if (!player || player.status !== 'active') return res.status(403).json({ error: { code: 'PLAYER_ACCOUNT_UNAVAILABLE', message: 'This player account is unavailable.' } });
    const session = await openPlayerSession(player, 'android', parsed.data.deviceId);
    const linked = await loadLinkedIdentity(player._id);
    return res.json({ data: { ...session, providers: linked.providers, email: linked.email } });
  } catch (error) {
    const issue = error as { status?: number; code?: string; message?: string };
    return res.status(issue.status || 503).json({ error: { code: issue.code || 'PLAY_GAMES_UNAVAILABLE', message: issue.status && issue.status < 500 ? issue.message : 'Google Play Games sign-in is temporarily unavailable.' } });
  }
});

playerRouter.post('/auth/play-games/link', requirePlayer, async (req, res) => {
  const parsed = playGamesLinkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Play Games account linking request is invalid.' } });
  try {
    const identity = await verifyPlayGamesServerCode(parsed.data.code);
    const existing = await Player.findOne({ playGamesPlayerId: identity.playerId }).select('_id');
    if (existing && String(existing._id) !== req.player!.id) return res.status(409).json({ error: { code: 'PLAY_GAMES_ALREADY_LINKED', message: 'That Play Games profile is already linked to another Arrows account.' } });
    await Player.updateOne({ _id: req.player!.id, $or: [{ playGamesPlayerId: { $exists: false } }, { playGamesPlayerId: identity.playerId }] }, { $set: { playGamesPlayerId: identity.playerId } });
    const player = await Player.findById(req.player!.id).select('+playGamesPlayerId');
    if (!player || player.playGamesPlayerId !== identity.playerId) return res.status(409).json({ error: { code: 'PLAY_GAMES_ALREADY_LINKED', message: 'This Arrows account is already linked to a different Play Games profile.' } });
    const session = await openPlayerSession(player, 'android', parsed.data.deviceId);
    const linked = await loadLinkedIdentity(player._id);
    return res.json({ data: { ...session, providers: linked.providers, email: linked.email } });
  } catch (error) {
    const issue = error as { status?: number; code?: string; message?: string };
    return res.status(issue.status || 503).json({ error: { code: issue.code || 'PLAY_GAMES_UNAVAILABLE', message: issue.status && issue.status < 500 ? issue.message : 'Google Play Games sign-in is temporarily unavailable.' } });
  }
});

playerRouter.post('/auth/play-games/recovery/request', async (req, res) => {
  const parsed = playGamesRecoveryRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid recovery email.' } });
  try {
    await verifyPlayGamesServerCode(parsed.data.code);
    await sendEmailOtp(normalizeEmail(parsed.data.email), 'sign-in', null);
    return res.json({ data: { sent: true, expiresInSeconds: 600 } });
  } catch (error) { return emailOtpErrorResponse(res, error); }
});

playerRouter.post('/auth/play-games/recovery/verify', async (req, res) => {
  const parsed = playGamesRecoveryVerifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid recovery email and six-digit code.' } });
  try {
    const identity = await verifyPlayGamesServerCode(parsed.data.code);
    await consumeEmailOtp(normalizeEmail(parsed.data.email), parsed.data.recoveryCode, 'sign-in');
    let emailIdentity = await PlayerEmailIdentity.findOne({ email: normalizeEmail(parsed.data.email) }).lean();
    if (!emailIdentity) {
      const legacy = await LegacyPlayerIdentity.findOne({ email: normalizeEmail(parsed.data.email) }).select('+email').lean();
      if (legacy) {
        await PlayerEmailIdentity.create({ playerId: legacy.playerId, email: normalizeEmail(parsed.data.email) }).catch(() => undefined);
        emailIdentity = await PlayerEmailIdentity.findOne({ email: normalizeEmail(parsed.data.email) }).lean();
      }
    }
    const player = emailIdentity ? await Player.findById(emailIdentity.playerId).select('+playGamesPlayerId') : null;
    if (!player || player.status !== 'active') return res.status(401).json({ error: { code: 'PLAYER_RECOVERY_INVALID', message: 'The recovery details were not accepted.' } });
    const existing = await Player.findOne({ playGamesPlayerId: identity.playerId }).select('_id');
    if (existing && String(existing._id) !== String(player._id)) return res.status(409).json({ error: { code: 'PLAY_GAMES_ALREADY_LINKED', message: 'That Play Games profile is linked to a different Arrows account.' } });
    if (player.playGamesPlayerId && player.playGamesPlayerId !== identity.playerId) return res.status(409).json({ error: { code: 'PLAYER_HAS_DIFFERENT_PLAY_GAMES', message: 'This Arrows account is linked to another Play Games profile.' } });
    player.playGamesPlayerId = identity.playerId;
    await player.save();
    const session = await openPlayerSession(player, 'android', parsed.data.deviceId);
    const linked = await loadLinkedIdentity(player._id);
    return res.json({ data: { ...session, providers: linked.providers, email: linked.email } });
  } catch (error) {
    const issue = error as { status?: number; code?: string; message?: string };
    return res.status(issue.status || 503).json({ error: { code: issue.code || 'PLAYER_RECOVERY_FAILED', message: issue.status && issue.status < 500 ? issue.message : 'Account recovery is temporarily unavailable.' } });
  }
});

playerRouter.post('/auth/email/request', requireEmailSignInEnabled, async (req, res) => {
  const parsed = emailOtpRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
  try { await sendEmailOtp(normalizeEmail(parsed.data.email), 'sign-in', null); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  res.json({ data: { sent: true, expiresInSeconds: 600 } });
});

playerRouter.post('/auth/email/verify', requireEmailSignInEnabled, async (req, res) => {
  const parsed = emailOtpVerifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email and 6-digit code.' } });
  const email = normalizeEmail(parsed.data.email);
  try { await consumeEmailOtp(email, parsed.data.code, 'sign-in'); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  let emailIdentity = await PlayerEmailIdentity.findOne({ email }).lean();
  const existingLegacyIdentity = emailIdentity ? null : await LegacyPlayerIdentity.findOne({ email }).select('+email').lean();
  let playerId = emailIdentity?.playerId ?? null;
  if (!playerId && existingLegacyIdentity) {
    playerId = existingLegacyIdentity.playerId;
    await PlayerEmailIdentity.create({ playerId, email }).catch(async (error: unknown) => {
      if ((error as { code?: number }).code !== 11000) throw error;
      emailIdentity = await PlayerEmailIdentity.findOne({ email }).lean();
      if (!emailIdentity) throw error;
      playerId = emailIdentity.playerId;
    });
  }
  if (!playerId && parsed.data.platform === 'android') {
    return res.status(404).json({ error: { code: 'EMAIL_SAVE_NOT_FOUND', message: 'No existing email save was found. Sign in with Google Play Games to start playing.' } });
  }
  if (!playerId) {
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        emailIdentity = await PlayerEmailIdentity.findOne({ email }).session(dbSession).lean();
        if (emailIdentity) { playerId = emailIdentity.playerId; return; }
        const legacyIdentity = await LegacyPlayerIdentity.findOne({ email }).select('+email').session(dbSession).lean();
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
  const session = await openPlayerSession(player, parsed.data.platform, parsed.data.deviceId);
  const identity = await loadLinkedIdentity(player._id);
  res.json({ data: { ...session, providers: identity.providers, email } });
});

export async function openPlayerSession(player: { _id: mongoose.Types.ObjectId; publicId: string }, platform: 'android' | 'web' | 'windows' | 'unknown', deviceId = '') {
  const cloud = await playerCloudSnapshot(player._id);
  const credential = randomBytes(32).toString('base64url');
  const now = new Date();
  await PlayerSession.create({ playerId: player._id, credentialHash: hashPlayerCredential(credential), platform, deviceId, expiresAt: new Date(now.getTime() + env.PLAYER_TOKEN_TTL_DAYS * 86_400_000), lastActiveAt: now });
  await Player.updateOne({ _id: player._id, status: 'active' }, { $set: { lastActiveAt: now, platform, accountType: 'linked' } });
  return { credential, playerId: player.publicId, cloud };
}

playerRouter.post('/auth/browser-session', requirePlayer, async (req, res) => {
  if (req.get('x-arrows-client') !== 'web' || !isTrustedBrowserOrigin(req.get('origin')) || !req.player!.currentSessionId) {
    return res.status(403).json({ error: { code: 'BROWSER_SESSION_NOT_ALLOWED', message: 'A trusted browser sign-in is required.' } });
  }
  const credential = randomBytes(32).toString('base64url');
  const now = new Date();
  const session = await PlayerSession.findOneAndUpdate(
    { _id: req.player!.currentSessionId, playerId: req.player!.id, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { credentialHash: hashPlayerCredential(credential), lastActiveAt: now, platform: 'web' } },
    { new: true },
  ).select('expiresAt').lean();
  if (!session) return res.status(401).json({ error: { code: 'PLAYER_SESSION_EXPIRED', message: 'Sign in again to continue.' } });
  res.cookie('arrows_session', credential, { ...browserCookieOptions, maxAge: Math.max(0, session.expiresAt.getTime() - now.getTime()) });
  res.json({ data: { browserSession: true } });
});

playerRouter.post('/auth/email/link/request', requireEmailSignInEnabled, requirePlayer, async (req, res) => {
  const parsed = emailOtpRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter a valid email address.' } });
  const email = normalizeEmail(parsed.data.email);
  try { await sendEmailOtp(email, 'link', new mongoose.Types.ObjectId(req.player!.id)); }
  catch (error) { return emailOtpErrorResponse(res, error); }
  res.json({ data: { sent: true, expiresInSeconds: 600 } });
});

playerRouter.post('/auth/email/link/verify', requireEmailSignInEnabled, requirePlayer, async (req, res) => {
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
  const identity = await loadLinkedIdentity(req.player!.id);
  res.json({ data: { ...identity, providers: [...new Set([...identity.providers, 'email'])], email } });
});

async function playerCloudSnapshot(playerId: mongoose.Types.ObjectId | string) {
  const [player, wallet, savedProgress, inventory, entitlements, verifiedProgress] = await Promise.all([
    Player.findById(playerId).select('displayName').lean(),
    Wallet.findOne({ playerId }).lean(), PlayerProgress.findOne({ playerId }).lean(),
    Inventory.find({ playerId }).lean(), Entitlement.find({ playerId, active: true }).select('entitlement').lean(),
    VerifiedProgress.findOne({ playerId }).select('campaignUnlockedLevel verifiedCampaignClears').lean(),
  ]);
  return buildPlayerCloudSnapshot({ player, wallet, savedProgress, inventory, entitlements, verifiedProgress });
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

playerRouter.get('/identity', requirePlayer, async (req, res) => {
  res.json({ data: await loadLinkedIdentity(req.player!.id) });
});

playerRouter.get('/sessions', requirePlayer, async (req, res) => {
  const sessions = await PlayerSession.find({ playerId: req.player!.id, revokedAt: null, expiresAt: { $gt: new Date() } })
    .select('platform deviceId createdAt lastActiveAt expiresAt')
    .sort({ lastActiveAt: -1 }).limit(50).lean();
  res.json({ data: { items: sessions.map((session) => ({ id: String(session._id), platform: session.platform, deviceId: session.deviceId || null, createdAt: session.createdAt, lastActiveAt: session.lastActiveAt, expiresAt: session.expiresAt, current: String(session._id) === req.player!.currentSessionId })) } });
});

playerRouter.delete('/sessions/:sessionId', requirePlayer, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.sessionId)) return res.status(404).json({ error: { code: 'SESSION_NOT_FOUND', message: 'Session was not found.' } });
  const result = await PlayerSession.updateOne({ _id: req.params.sessionId, playerId: req.player!.id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (result.modifiedCount !== 1) return res.status(404).json({ error: { code: 'SESSION_NOT_FOUND', message: 'Session was not found.' } });
  res.json({ data: { revoked: true, sessionId: req.params.sessionId } });
});

playerRouter.post('/logout', requirePlayer, async (req, res) => {
  const credential = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,64})$/)?.[1];
  if (req.player!.currentSessionId) await PlayerSession.updateOne({ _id: req.player!.currentSessionId, playerId: req.player!.id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  else if (credential) {
    const credentialHash = hashPlayerCredential(credential);
    await Player.updateOne({ _id: req.player!.id, credentialHash }, { $unset: { credentialHash: 1, credentialExpiresAt: 1 } });
  } else return res.status(401).json({ error: { code: 'PLAYER_AUTH_REQUIRED', message: 'Player session is required.' } });
  res.clearCookie('arrows_session', browserCookieOptions);
  res.json({ data: { loggedOut: true, onlineRevoked: true } });
});

playerRouter.post('/logout-all', requirePlayer, async (req, res) => {
  const now = new Date();
  const [sessions] = await Promise.all([
    PlayerSession.updateMany({ playerId: req.player!.id, revokedAt: null }, { $set: { revokedAt: now } }),
    Player.updateOne({ _id: req.player!.id }, { $unset: { credentialHash: 1, credentialExpiresAt: 1 } }),
  ]);
  res.clearCookie('arrows_session', browserCookieOptions);
  res.json({ data: { loggedOut: true, revokedSessions: sessions.modifiedCount } });
});

playerRouter.get('/me', requirePlayer, async (req, res) => {
  const player = await Player.findById(req.player!.id).select('-credentialHash').lean();
  if (!player) return res.status(404).json({ error: { code: 'PLAYER_NOT_FOUND', message: 'Player was not found.' } });
  const [wallet, progress, inventory, entitlements, migration, verifiedProgress] = await Promise.all([
    Wallet.findOne({ playerId: req.player!.id }).lean(), PlayerProgress.findOne({ playerId: req.player!.id }).lean(),
    Inventory.find({ playerId: req.player!.id }).lean(), Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement grantedAt').lean(),
    MigrationRecord.findOne({ playerId: req.player!.id }).select('-payloadHash').lean(),
    VerifiedProgress.findOne({ playerId: req.player!.id }).select('campaignUnlockedLevel verifiedCampaignClears').lean(),
  ]);
  res.json({ data: { player, wallet: { balance: wallet?.balance ?? 0, debtBalance: wallet?.debtBalance ?? 0, revision: wallet?.revision ?? 0, authority: 'server' }, progress, verifiedProgress: { campaignUnlockedLevel: verifiedProgress?.campaignUnlockedLevel ?? 1, verifiedCampaignClears: verifiedProgress?.verifiedCampaignClears ?? 0, authority: 'server' }, inventory, entitlements, migration } });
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
      const syncedName = typeof merged.settings.playerName === 'string' ? merged.settings.playerName.trim().slice(0, 32) : '';
      if (syncedName) await Player.updateOne({ _id: req.player!.id }, { $set: { displayName: syncedName } }, { session });
      await recordCosmeticClaims(new mongoose.Types.ObjectId(req.player!.id), input.progress.unlockedCosmetics, 'offline_sync', session);
      await SynchronizationEvent.create([{ playerId: req.player!.id, eventId: input.eventId, eventType: 'progress_snapshot', payloadHash, status: 'accepted' }], { session });
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    duplicate = true;
  } finally { await session.endSession(); }
  const [wallet, progress, inventory, entitlements, verifiedProgress] = await Promise.all([
    Wallet.findOne({ playerId: req.player!.id }).lean(), PlayerProgress.findOne({ playerId: req.player!.id }).lean(),
    Inventory.find({ playerId: req.player!.id }).lean(), Entitlement.find({ playerId: req.player!.id, active: true }).select('entitlement').lean(),
    VerifiedProgress.findOne({ playerId: req.player!.id }).select('campaignUnlockedLevel verifiedCampaignClears').lean(),
  ]);
  res.json({ data: { synchronized: true, duplicate, progress, wallet: { balance: wallet?.balance ?? 0, debtBalance: wallet?.debtBalance ?? 0, revision: wallet?.revision ?? 0, authority: 'server' }, verifiedProgress: { campaignUnlockedLevel: verifiedProgress?.campaignUnlockedLevel ?? 1, verifiedCampaignClears: verifiedProgress?.verifiedCampaignClears ?? 0, authority: 'server' }, inventory, entitlements, conflictPolicy: 'monotonic_progress; latest_preferences; server_wallet_is_authoritative' } });
});

playerRouter.get('/daily-reward/history', requirePlayer, async (req, res) => {
  const [claims, rewards] = await Promise.all([
    RewardClaim.find({ playerId: req.player!.id, rewardType: 'daily_login' }).sort({ rewardKey: -1 }).limit(90).lean(),
    DailyReward.find({ day: { $gte: 1, $lte: 7 }, active: true }).sort({ day: 1 }).select('day coins').lean(),
  ]);
  res.json({ data: { dayKey: new Date().toISOString().slice(0, 10), history: claims.map((claim) => ({ date: claim.rewardKey, amount: claim.amount, streakCount: Number(claim.referenceId) || 1 })), rewards: rewards.map(({ day, coins }) => ({ day, coins })) } });
});

playerRouter.post('/daily-reward/claim', requirePlayer, async (req, res) => {
  const body = z.object({}).strict().safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Daily reward request is invalid.' } });
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86_400_000).toISOString().slice(0, 10);
  const [recentClaims, rewards] = await Promise.all([
    RewardClaim.find({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: { $in: [today, yesterday] } }).lean(),
    DailyReward.find({ day: { $gte: 1, $lte: 7 }, active: true }).lean(),
  ]);
  const already = recentClaims.find((claim) => claim.rewardKey === today);
  const previous = recentClaims.find((claim) => claim.rewardKey === yesterday);
  if (already) {
    const wallet = await Wallet.findOne({ playerId: req.player!.id }).lean();
    const streakCount = Number(already.referenceId) || 1;
    return res.json({ data: { claimed: true, duplicate: true, amount: already.amount, streakDay: ((streakCount - 1) % 7) + 1, streakCount, dayKey: today, balance: wallet?.balance ?? 0, revision: wallet?.revision ?? 0 } });
  }
  const streakCount = previous?.rewardKey === yesterday ? (Number(previous.referenceId) || 1) + 1 : 1;
  const streakDay = ((streakCount - 1) % 7) + 1;
  const reward = rewards.find((item) => item.day === streakDay);
  if (!reward || reward.coins <= 0) return res.status(503).json({ error: { code: 'REWARD_UNAVAILABLE', message: 'Daily rewards are not configured.' } });
  const session = await mongoose.startSession();
  let duplicate = false;
  let amount = reward.coins;
  let claimedStreakCount = streakCount;
  let balance = 0;
  let revision = 0;
  try {
    await session.withTransaction(async () => {
      const existingClaim = await RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today }).session(session).lean();
      if (existingClaim) {
        duplicate = true;
        amount = existingClaim.amount;
        claimedStreakCount = Number(existingClaim.referenceId) || 1;
        const wallet = await Wallet.findOne({ playerId: req.player!.id }).session(session).select('balance revision').lean();
        balance = wallet?.balance ?? 0; revision = wallet?.revision ?? 0;
        return;
      }
      const walletChange = await applyWalletDelta({ playerId: req.player!.id, amount: reward.coins, type: 'reward', source: 'daily_login', referenceId: today, idempotencyKey: `daily:${req.player!.id}:${today}`, session });
      await RewardClaim.create([{ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today, amount: reward.coins, referenceId: String(streakCount), claimedAt: now }], { session });
      await PlayerProgress.updateOne({ playerId: req.player!.id }, { $setOnInsert: { playerId: req.player!.id }, $set: { loginStreakCount: streakCount, lastLoginClaimDate: today, syncedAt: now } }, { upsert: true, session });
      balance = walletChange.balance;
      revision = walletChange.revision;
    });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    duplicate = true;
    const [claim, wallet] = await Promise.all([
      RewardClaim.findOne({ playerId: req.player!.id, rewardType: 'daily_login', rewardKey: today }).lean(),
      Wallet.findOne({ playerId: req.player!.id }).lean(),
    ]);
    if (!claim) return res.status(503).json({ error: { code: 'REWARD_CLAIM_FAILED', message: 'Daily reward could not be saved.' } });
    amount = claim.amount;
    claimedStreakCount = Number(claim.referenceId) || streakCount;
    balance = wallet?.balance ?? 0; revision = wallet?.revision ?? 0;
  } finally { await session.endSession(); }
  res.json({ data: { claimed: true, duplicate, amount, streakDay: ((claimedStreakCount - 1) % 7) + 1, streakCount: claimedStreakCount, dayKey: today, balance, revision } });
});

playerRouter.post('/me/delete', requirePlayer, async (req, res) => {
  const confirmation = z.object({ confirm: z.literal(true) }).strict().safeParse(req.body);
  if (!confirmation.success) return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Confirm account deletion to continue.' } });
  const playerId = new mongoose.Types.ObjectId(req.player!.id);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const [emailRows, legacyRows] = await Promise.all([
        PlayerEmailIdentity.find({ playerId }).select('email').session(session).lean(),
        LegacyPlayerIdentity.find({ playerId }).select('+email').session(session).lean(),
      ]);
      const accountEmails = [...new Set([...emailRows.map((row) => row.email), ...legacyRows.map((row) => row.email).filter((email): email is string => Boolean(email))])];
      await Player.updateOne({ _id: playerId }, { $set: { status: 'deleted', deletedAt: new Date(), displayName: 'Deleted player', publicId: `deleted_${randomBytes(16).toString('hex')}` }, $unset: { credentialHash: 1, credentialExpiresAt: 1 } }, { session });
      await PlayerSession.deleteMany({ playerId }, { session });
      await LegacyPlayerIdentity.deleteMany({ playerId }, { session });
      await PlayerEmailIdentity.deleteMany({ playerId }, { session });
      await EmailOtpChallenge.deleteMany({ $or: [{ playerId }, { email: { $in: accountEmails } }] }, { session });
      await EmailOtpCooldown.deleteMany({ key: { $in: accountEmails.flatMap((email) => ['sign-in', 'link'].map((action) => hashPlayerCredential(`email-otp:${action}:${email}`))) } }, { session });
      await PlayerProgress.deleteMany({ playerId }, { session });
      await Inventory.deleteMany({ playerId }, { session });
      await Entitlement.updateMany({ playerId, active: true }, { $set: { active: false, revokedAt: new Date() } }, { session });
      await MigrationRecord.deleteMany({ playerId }, { session });
      await SynchronizationEvent.deleteMany({ playerId }, { session });
      await PlayerAchievement.deleteMany({ playerId }, { session });
      await GameplayCompletion.deleteMany({ playerId }, { session });
      await GameplayRiskSignal.deleteMany({ playerId }, { session });
      await AnalyticsEvent.deleteMany({ playerId }, { session });
      await AnalyticsConsent.deleteMany({ playerId }, { session });
      const entries = await GiveawayParticipant.find({ playerId }).select('giveawayId').session(session).lean();
      const giveawayIds = [...new Set(entries.map((entry) => entry.giveawayId))];
      await GiveawayParticipant.deleteMany({ playerId }, { session });
      for (const giveawayId of giveawayIds) {
        const entryCount = await GiveawayParticipant.countDocuments({ giveawayId }).session(session);
        await Giveaway.updateOne({ giveawayId }, { $set: { entryCount } }, { session });
      }
      await AdRewardSession.updateMany({ playerId, status: 'pending' }, { $set: { status: 'expired' } }, { session });
    });
  } finally { await session.endSession(); }
  res.clearCookie('arrows_session', browserCookieOptions);
  res.json({ data: { deleted: true } });
});
