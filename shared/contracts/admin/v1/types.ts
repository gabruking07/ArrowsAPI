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
  | 'arrows.config.manage'
  | 'arrows.health.read'
  | 'arrows.purchases.manage'
  | 'arrows.gameplay.read'
  | 'arrows.gameplay.manage'
  | 'arrows.achievements.read'
  | 'arrows.achievements.manage'
  | 'arrows.analytics.read'
  | 'arrows.giveaways.read'
  | 'arrows.giveaways.manage';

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
  rewardedAdUnitId?: string;
  campaignLevelCoins?: number;
  dailyChallengeCoins?: number;
  challengeCoins?: number;
  featureFlags: Record<string, boolean>;
}

export interface ReasonRequest { reason: string }
export interface ConfigurationPublish extends GameConfiguration, ReasonRequest {}
export interface ConfigurationDraftSave extends ReasonRequest { configuration: GameConfiguration }
export interface CoinPackageUpdate extends ReasonRequest {
  coins?: number;
  bonusCoins?: number;
  description?: string;
  enabled?: boolean;
  displayOrder?: number;
}
export interface AchievementDefinition extends ReasonRequest {
  achievementId: string;
  name: string;
  description: string;
  rule: { kind: 'campaign_levels' | 'daily_completions' | 'challenge_completions'; threshold: number; rewardCoins?: number };
  active?: boolean;
}
export type AchievementUpdate = Partial<Omit<AchievementDefinition, 'achievementId' | 'reason'>> & ReasonRequest;
export interface GiveawayCreate extends ReasonRequest {
  giveawayId: string;
  title: string;
  rewardType: 'coins' | 'cosmetic';
  rewardAmount: number;
  cosmeticId: string;
  startsAt: string;
  endsAt: string;
  maxWinners: number;
  maxEntries?: number;
  minimumVerifiedLevel?: number;
  status: 'draft' | 'scheduled' | 'active' | 'closed';
}
export type GiveawayUpdate = Partial<Omit<GiveawayCreate, 'giveawayId' | 'reason'>> & ReasonRequest;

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
  | { method: 'DELETE'; path: '/billing-settings'; permission: 'arrows.config.manage' }
  | { method: 'GET'; path: '/health/diagnostics'; permission: 'arrows.health.read' }
  | { method: 'GET'; path: '/purchases/fulfillment'; permission: 'arrows.purchases.read' }
  | { method: 'GET'; path: '/purchases/refunds'; permission: 'arrows.purchases.read' }
  | { method: 'GET'; path: '/purchases/notifications'; permission: 'arrows.purchases.read' }
  | { method: 'POST'; path: '/purchases/fulfillment/{id}/retry'; permission: 'arrows.purchases.manage' }
  | { method: 'GET'; path: '/gameplay/risk'; permission: 'arrows.gameplay.read' }
  | { method: 'PATCH'; path: '/gameplay/risk/{id}/review'; permission: 'arrows.gameplay.manage' }
  | { method: 'GET'; path: '/coin-packages'; permission: 'arrows.coins.read' }
  | { method: 'PATCH'; path: '/coin-packages/{productId}'; permission: 'arrows.coins.manage' }
  | { method: 'GET'; path: '/configuration/draft'; permission: 'arrows.config.read' }
  | { method: 'PUT'; path: '/configuration/draft'; permission: 'arrows.config.manage' }
  | { method: 'POST'; path: '/configuration/draft/publish'; permission: 'arrows.config.manage' }
  | { method: 'POST'; path: '/configuration/rollback/{version}'; permission: 'arrows.config.manage' }
  | { method: 'GET'; path: '/achievements'; permission: 'arrows.achievements.read' }
  | { method: 'POST'; path: '/achievements'; permission: 'arrows.achievements.manage' }
  | { method: 'PATCH'; path: '/achievements/{achievementId}'; permission: 'arrows.achievements.manage' }
  | { method: 'GET'; path: '/analytics/summary'; permission: 'arrows.analytics.read' }
  | { method: 'GET'; path: '/giveaways'; permission: 'arrows.giveaways.read' }
  | { method: 'POST'; path: '/giveaways'; permission: 'arrows.giveaways.manage' }
  | { method: 'PATCH'; path: '/giveaways/{giveawayId}'; permission: 'arrows.giveaways.manage' }
  | { method: 'POST'; path: '/giveaways/{giveawayId}/draw'; permission: 'arrows.giveaways.manage' }
  | { method: 'GET'; path: '/giveaways/{giveawayId}/participants'; permission: 'arrows.giveaways.read' };
