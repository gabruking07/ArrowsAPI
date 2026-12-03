/** Public TypeScript types for the Arrows Admin API v1 contract. */
export type AdminPermission =
  | 'arrows.overview.read'
  | 'arrows.players.read'
  | 'arrows.players.suspend'
  | 'arrows.inventory.manage'
  | 'arrows.migrations.manage'
  | 'arrows.coins.read'
  | 'arrows.coins.manage'
  | 'arrows.purchases.read'
  | 'arrows.cosmetics.read'
  | 'arrows.cosmetics.manage'
  | 'arrows.redeem_codes.read'
  | 'arrows.redeem_codes.create'
  | 'arrows.config.read'
  | 'arrows.config.manage';

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
}

export interface ApiError {
  error: { code: string; message: string; requestId?: string };
}

export interface PlayerStatusChange {
  status: 'active' | 'suspended';
  reason: string;
}

export interface InventoryGrant {
  cosmeticId: string;
  reason: string;
}

export interface InventoryReview {
  approve: boolean;
  reason: string;
}

export interface MigrationReview {
  decision: 'approve' | 'reject';
  reason: string;
}

export interface CoinAdjustment {
  playerId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
}

export interface GameConfiguration {
  maintenanceMode: boolean;
  shopAvailable: boolean;
  redeemCodesAvailable: boolean;
  giveawayAvailable: boolean;
  minimumSupportedVersion: string;
  recommendedVersion: string;
  updateMessage: string;
  requiredUpdate: boolean;
  interstitialCooldownSeconds: number;
  rewardedAdCoins: number;
  featureFlags: Record<string, boolean>;
}

export type AdminRoute =
  | { method: 'GET'; path: '/overview'; permission: 'arrows.overview.read' }
  | { method: 'GET'; path: '/players'; permission: 'arrows.players.read' }
  | { method: 'GET'; path: '/players/{playerId}'; permission: 'arrows.players.read' }
  | { method: 'PATCH'; path: '/players/{playerId}'; permission: 'arrows.players.suspend' }
  | { method: 'POST'; path: '/players/{playerId}/inventory'; permission: 'arrows.inventory.manage' }
  | { method: 'PATCH'; path: '/players/{playerId}/inventory/{cosmeticId}'; permission: 'arrows.inventory.manage' }
  | { method: 'PATCH'; path: '/players/{playerId}/migration'; permission: 'arrows.migrations.manage' }
  | { method: 'GET'; path: '/transactions'; permission: 'arrows.coins.read' }
  | { method: 'POST'; path: '/transactions'; permission: 'arrows.coins.manage' }
  | { method: 'GET'; path: '/purchases'; permission: 'arrows.purchases.read' }
  | { method: 'GET'; path: '/cosmetics'; permission: 'arrows.cosmetics.read' }
  | { method: 'POST'; path: '/cosmetics'; permission: 'arrows.cosmetics.manage' }
  | { method: 'PATCH'; path: '/cosmetics/{cosmeticId}'; permission: 'arrows.cosmetics.manage' }
  | { method: 'GET'; path: '/redeem-codes'; permission: 'arrows.redeem_codes.read' }
  | { method: 'POST'; path: '/redeem-codes'; permission: 'arrows.redeem_codes.create' }
  | { method: 'PATCH'; path: '/redeem-codes/{codeId}'; permission: 'arrows.redeem_codes.create' }
  | { method: 'GET'; path: '/configuration'; permission: 'arrows.config.read' }
  | { method: 'PATCH'; path: '/configuration'; permission: 'arrows.config.manage' }
  | { method: 'GET'; path: '/billing-settings'; permission: 'arrows.config.read' }
  | { method: 'PATCH'; path: '/billing-settings'; permission: 'arrows.config.manage' }
  | { method: 'DELETE'; path: '/billing-settings'; permission: 'arrows.config.manage' };
