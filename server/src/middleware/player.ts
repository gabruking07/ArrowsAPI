import { createHmac } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { Player, PlayerSession } from '../database/models/Player.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      player?: { id: string; publicId: string; status: string; reportedProgress?: { unlockedLevel: number; completedLevels: number; totalCleared: number } | null };
      serviceAdmin?: { id: string; permission: string };
    }
  }
}

export function hashPlayerCredential(value: string) {
  return createHmac('sha256', env.PLAYER_TOKEN_PEPPER).update(value).digest('hex');
}

export async function requirePlayer(req: Request, res: Response, next: NextFunction) {
  const credential = req.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43,64})$/)?.[1];
  if (!credential) return res.status(401).json({ error: { code: 'PLAYER_AUTH_REQUIRED', message: 'Player session is required.' } });
  const credentialHash = hashPlayerCredential(credential);
  const session = await PlayerSession.findOne({ credentialHash, expiresAt: { $gt: new Date() }, revokedAt: null }).select('+credentialHash').lean();
  const player = session
    ? await Player.findById(session.playerId).lean()
    : await Player.findOne({ credentialHash, credentialExpiresAt: { $gt: new Date() } }).select('+credentialHash').lean();
  if (!player || player.status !== 'active') return res.status(401).json({ error: { code: 'PLAYER_SESSION_INVALID', message: 'Player session is unavailable.' } });
  if (session) void PlayerSession.updateOne({ _id: session._id }, { $set: { lastActiveAt: new Date() } });
  void Player.updateOne({ _id: player._id }, { $set: { lastActiveAt: new Date() } });
  req.player = { id: String(player._id), publicId: player.publicId, status: player.status };
  next();
}
