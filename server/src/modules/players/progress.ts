export type ProgressSnapshot = {
  unlockedLevel: number;
  completedLevels: number;
  totalCleared: number;
  hints: number;
  loginStreakCount: number;
  lastLoginClaimDate: string | null;
  perfectClears: number;
  bestStreakAllTime: number;
  challengesCompleted: number;
  starsByLevel: Record<string, number>;
  bestMovesByLevel: Record<string, number>;
  dailyCompletedDates: string[];
  unlockedCosmetics: string[];
  customLevels: Record<string, unknown>[];
  settings: Record<string, unknown>;
  updatedAt?: string;
  clientUpdatedAt?: Date | string;
};

export function mergeProgressSnapshot(current: Partial<ProgressSnapshot> | null | undefined, incoming: ProgressSnapshot): Omit<ProgressSnapshot, 'updatedAt'> & { clientUpdatedAt: Date } {
  const stars = { ...(current?.starsByLevel ?? {}) };
  for (const [level, count] of Object.entries(incoming.starsByLevel)) stars[level] = Math.max(stars[level] ?? 0, count);
  const bestMoves = { ...(current?.bestMovesByLevel ?? {}) };
  for (const [level, moves] of Object.entries(incoming.bestMovesByLevel)) bestMoves[level] = Math.min(bestMoves[level] ?? moves, moves);
  const customById = new Map<string, Record<string, unknown>>();
  for (const item of [...(current?.customLevels ?? []), ...incoming.customLevels]) {
    const id = typeof item.id === 'string' ? item.id : JSON.stringify(item);
    customById.set(id, { ...(customById.get(id) ?? {}), ...item });
  }
  const latest = incoming.updatedAt ? new Date(incoming.updatedAt) : new Date();
  const oldTimestamp = current?.clientUpdatedAt ?? current?.updatedAt;
  const oldSettingsAt = oldTimestamp ? new Date(oldTimestamp) : null;
  // The persisted snapshot wins timestamp ties. A client can upload the same
  // millisecond timestamp from a stale/offline copy, so equality is not proof
  // that its consumable hint balance or preferences are newer.
  const incomingIsNewer = !oldSettingsAt || !Number.isFinite(oldSettingsAt.valueOf()) || latest > oldSettingsAt;
  return {
    unlockedLevel: Math.max(current?.unlockedLevel ?? 1, incoming.unlockedLevel),
    completedLevels: Math.max(current?.completedLevels ?? 0, incoming.completedLevels),
    totalCleared: Math.max(current?.totalCleared ?? 0, incoming.totalCleared),
    hints: incomingIsNewer ? incoming.hints : (current?.hints ?? incoming.hints),
    loginStreakCount: Math.max(current?.loginStreakCount ?? 0, incoming.loginStreakCount),
    lastLoginClaimDate: [current?.lastLoginClaimDate ?? '', incoming.lastLoginClaimDate ?? ''].sort().at(-1) || null,
    perfectClears: Math.max(current?.perfectClears ?? 0, incoming.perfectClears),
    bestStreakAllTime: Math.max(current?.bestStreakAllTime ?? 0, incoming.bestStreakAllTime),
    challengesCompleted: Math.max(current?.challengesCompleted ?? 0, incoming.challengesCompleted),
    starsByLevel: stars,
    bestMovesByLevel: bestMoves,
    dailyCompletedDates: [...new Set([...(current?.dailyCompletedDates ?? []), ...incoming.dailyCompletedDates])].slice(-5_000),
    unlockedCosmetics: [...new Set([...(current?.unlockedCosmetics ?? []), ...incoming.unlockedCosmetics])].slice(0, 500),
    customLevels: [...customById.values()].slice(-24),
    settings: incomingIsNewer ? incoming.settings : (current?.settings ?? incoming.settings),
    clientUpdatedAt: incomingIsNewer ? latest : oldSettingsAt || latest,
  };
}
