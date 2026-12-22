import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { adminServiceKeys, env, legacyAdminPermissions } from '../config/env.js';
import { ServiceNonce } from '../database/models/Operations.js';

const permissionFor = (method: string, resource: string, path: string) => {
  if (resource === 'overview' && method === 'GET') return 'arrows.overview.read';
  if (resource === 'health' && method === 'GET') return 'arrows.health.read';
  if (method === 'POST' && /^\/players\/recovery\/lookup\/?$/i.test(path)) return 'arrows.migrations.manage';
  if (method === 'PATCH' && /^\/players\/[^/]+\/recovery\/?$/i.test(path)) return 'arrows.migrations.manage';
  if (resource === 'players' && path.endsWith('/migration') && method === 'PATCH') return 'arrows.migrations.manage';
  if (resource === 'players' && path.includes('/inventory') && ['POST', 'PATCH'].includes(method)) return 'arrows.inventory.manage';
  if (resource === 'players' && method === 'GET') return 'arrows.players.read';
  if (resource === 'players' && method === 'PATCH') return 'arrows.players.suspend';
  if (resource === 'players' && method === 'POST') return 'arrows.inventory.manage';
  if (resource === 'cosmetics' && method === 'GET') return 'arrows.cosmetics.read';
  if (resource === 'cosmetics' && ['POST','PATCH'].includes(method)) return 'arrows.cosmetics.manage';
  if (resource === 'redeem-codes' && method === 'GET') return 'arrows.redeem_codes.read';
  if (resource === 'redeem-codes' && ['POST','PATCH'].includes(method)) return 'arrows.redeem_codes.create';
  if (resource === 'configuration' && method === 'GET') return 'arrows.config.read';
  if (resource === 'configuration' && ['PATCH', 'POST', 'PUT'].includes(method)) return 'arrows.config.manage';
  if (resource === 'billing-settings' && method === 'GET') return 'arrows.config.read';
  if (resource === 'billing-settings' && ['PATCH', 'DELETE'].includes(method)) return 'arrows.config.manage';
  if (resource === 'transactions' && method === 'GET') return 'arrows.coins.read';
  if (resource === 'transactions' && method === 'POST') return 'arrows.coins.manage';
  if (resource === 'coin-packages' && method === 'GET') return 'arrows.coins.read';
  if (resource === 'coin-packages' && method === 'PATCH') return 'arrows.coins.manage';
  if (resource === 'achievements' && method === 'GET') return 'arrows.achievements.read';
  if (resource === 'achievements' && ['POST', 'PATCH'].includes(method)) return 'arrows.achievements.manage';
  if (resource === 'analytics' && method === 'GET') return 'arrows.analytics.read';
  if (resource === 'giveaways' && method === 'GET') return 'arrows.giveaways.read';
  if (resource === 'giveaways' && ['POST', 'PATCH'].includes(method)) return 'arrows.giveaways.manage';
  if (resource === 'gameplay' && method === 'GET') return 'arrows.gameplay.read';
  if (resource === 'gameplay' && method === 'PATCH') return 'arrows.gameplay.manage';
  if (resource === 'purchases' && method === 'GET') return 'arrows.purchases.read';
  if (resource === 'purchases' && method === 'POST' && /^\/purchases\/fulfillment\/[^/]+\/retry$/.test(path)) return 'arrows.purchases.manage';
  return null;
};

export async function requireAdminService(req: Request, res: Response, next: NextFunction) {
  const timestamp = req.get('x-kt-timestamp') || '';
  const nonce = req.get('x-kt-nonce') || '';
  const adminId = req.get('x-kt-admin') || '';
  const permission = req.get('x-kt-permission') || '';
  const app = req.get('x-kt-app') || '';
  const keyId = req.get('x-kt-key-id') || 'legacy';
  const supplied = req.get('x-kt-signature') || '';
  const time = Number(timestamp);
  const expectedPermission = permissionFor(req.method, req.path.split('/')[1] || '', req.path);
  const configuredKey = adminServiceKeys[keyId];
  const secret = configuredKey?.secret || (keyId === 'legacy' ? env.ADMIN_SERVICE_SECRET : undefined);
  const permissionAllowed = configuredKey ? configuredKey.permissions.includes(expectedPermission || '') : keyId === 'legacy' && legacyAdminPermissions.has(expectedPermission || '');
  if (!expectedPermission || permission !== expectedPermission || !permissionAllowed || !secret || app !== 'arrows' || !/^[A-Za-z0-9_.@-]{1,120}$/.test(adminId) || !/^[A-Za-z0-9_-]{16,120}$/.test(nonce) || !Number.isFinite(time) || Math.abs(Date.now() - time) > 60_000) {
    return res.status(401).json({ error: { code: 'SERVICE_AUTH_INVALID', message: 'Administrative integration authorization is invalid.' } });
  }
  const bodyHash = createHash('sha256').update(req.body === undefined ? '' : JSON.stringify(req.body)).digest('hex');
  const canonical = [keyId, timestamp, nonce, req.method.toUpperCase(), req.originalUrl, adminId, permission, app, bodyHash].join('\n');
  const expected = createHmac('sha256', secret).update(canonical).digest('hex');
  const left = Buffer.from(supplied);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return res.status(401).json({ error: { code: 'SERVICE_AUTH_INVALID', message: 'Administrative integration authorization is invalid.' } });
  try { await ServiceNonce.create({ nonce, expiresAt: new Date(Date.now() + 120_000) }); }
  catch (error) {
    if ((error as { code?: number }).code === 11000) return res.status(409).json({ error: { code: 'REQUEST_REPLAYED', message: 'This administrative request has already been used.' } });
    return next(error);
  }
  req.serviceAdmin = { id: adminId, permission };
  next();
}
