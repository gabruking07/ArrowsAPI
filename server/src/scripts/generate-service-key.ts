import { randomBytes } from 'node:crypto';

const keyId = `arrows-portal-${randomBytes(6).toString('hex')}`;
const secret = randomBytes(48).toString('base64url');
const permissions = [
  'arrows.overview.read', 'arrows.players.read', 'arrows.players.suspend', 'arrows.inventory.manage',
  'arrows.cosmetics.read', 'arrows.cosmetics.manage', 'arrows.migrations.manage', 'arrows.redeem_codes.read', 'arrows.redeem_codes.create',
  'arrows.config.read', 'arrows.config.manage', 'arrows.coins.read', 'arrows.coins.manage', 'arrows.purchases.read',
];
console.info('Add this key to the Arrows API ADMIN_SERVICE_KEYS secret and store the same key only in the KenoraTech Admin server secret store. Never put it in browser code or the Android app.');
console.info(JSON.stringify({ [keyId]: { secret, permissions } }));
