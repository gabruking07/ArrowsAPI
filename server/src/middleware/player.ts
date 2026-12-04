import { createHmac } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { corsOrigins, env } from '../config/env.js';
import { Player, PlayerSession } from '../database/models/Player.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      player?: { id: string; publicId: string; status: string; currentSessionId?: string; deviceId?: string; reportedProgress?: { unlockedLevel: number; completedLevels: number; totalCleared: number } | null };
      serviceAdmin?: { id: string; permission: string };
    }
  }
}

export function hashPlayerCredential(value: string) {
  return createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(value).digest('hex');
}

const localBrowserOrigins = ['capacitor://localhost', 'https://localhost', 'http://localhost:3000'];
export function isTrustedBrowserOrigin(origin: string | undefined): origin is string {
  return Boolean(origin && (corsOrigins.includes(origin) || localBrowserOrigins.includes(origin)));
}

function readSessionCookie(req: Request) {
  const pair = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('arrows_session='));
  const value = pair?.slice('arrows_session='.length);
  return value && /^[A-Za-z0-9_-]{43,64}$/.test(value) ? value : undefined;
}

export async function requirePlayer(req: Request, res: Response, next: NextFunction) {
  const bearer = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,64})$/)?.[1];
  const browserCookieAllowed = req.get('x-arrows-client') === 'web' && isTrustedBrowserOrigin(req.get('origin'));
  const credential = bearer ?? (browserCookieAllowed ? readSessionCookie(req) : undefined);
  if (!credential) return res.status(401).json({ error: { code: 'PLAYER_AUTH_REQUIRED', message: 'Player session is required.' } });
  const credentialHash = hashPlayerCredential(credential);
  const session = await PlayerSession.findOne({ credentialHash, expiresAt: { $gt: new Date() }, revokedAt: null }).select('+credentialHash').lean();
  const player = session
    ? await Player.findById(session.playerId).lean()
    : await Player.findOne({ credentialHash, credentialExpiresAt: { $gt: new Date() } }).select('+credentialHash').lean();
  if (!player || player.status !== 'active' || player.accountType !== 'linked') {
    return res.status(401).json({ error: { code: 'PLAYER_SIGN_IN_REQUIRED', message: 'Sign in to an account before using player services.' } });
  }
  if (session) void PlayerSession.updateOne({ _id: session._id }, { $set: { lastActiveAt: new Date() } }).exec().catch(() => undefined);
  void Player.updateOne({ _id: player._id }, { $set: { lastActiveAt: new Date() } }).exec().catch(() => undefined);
  req.player = { id: String(player._id), publicId: player.publicId, status: player.status, ...(session ? { currentSessionId: String(session._id), deviceId: session.deviceId ?? undefined } : {}) };
  next();
}
