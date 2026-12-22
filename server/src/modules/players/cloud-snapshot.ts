import type { ProgressSnapshot } from './progress.js';

type StoredProgress = Partial<Omit<ProgressSnapshot, 'updatedAt' | 'clientUpdatedAt' | 'starsByLevel' | 'bestMovesByLevel' | 'customLevels' | 'settings'>> & {
  clientUpdatedAt?: Date | null;
  starsByLevel?: unknown;
  bestMovesByLevel?: unknown;
  customLevels?: unknown[];
  settings?: unknown;
};

type SnapshotData = {
  player: { displayName?: string | null } | null;
  savedProgress: StoredProgress | null;
  inventory: Array<{ cosmeticId: string; status: string }>;
  entitlements: Array<{ entitlement: string }>;
  wallet: { balance?: number; debtBalance?: number; revision?: number } | null;
  verifiedProgress: { campaignUnlockedLevel?: number; verifiedCampaignClears?: number } | null;
};

export function buildPlayerCloudSnapshot({ player, savedProgress, inventory, entitlements, wallet, verifiedProgress }: SnapshotData) {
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
    displayName: player?.displayName ?? 'Player',
    progress,
    inventory: inventory.map(({ cosmeticId, status }) => ({ cosmeticId, status })),
    entitlements: entitlements.map(({ entitlement }) => ({ entitlement })),
    wallet: { balance: wallet?.balance ?? 0, debtBalance: wallet?.debtBalance ?? 0, revision: wallet?.revision ?? 0, authority: 'server' as const },
    verifiedProgress: { campaignUnlockedLevel: verifiedProgress?.campaignUnlockedLevel ?? 1, verifiedCampaignClears: verifiedProgress?.verifiedCampaignClears ?? 0, authority: 'server' as const },
  };
}
