import mongoose from 'mongoose';
import { Achievement, PlayerAchievement, RewardClaim } from '../database/models/Economy.js';
import { GameplayCompletion } from '../database/models/Operations.js';
import { applyWalletDelta } from './economy/wallet-ledger.js';

const supportedKinds = ['campaign_levels', 'daily_completions', 'challenge_completions'] as const;
type AchievementKind = typeof supportedKinds[number];
type Rule = { kind?: string; threshold?: number; rewardCoins?: number };

export async function evaluateServerAchievements(playerId: string, session: mongoose.ClientSession) {
  const counts = await GameplayCompletion.aggregate([
    { $match: { playerId: new mongoose.Types.ObjectId(playerId), status: 'verified' } },
    { $group: { _id: '$mode', count: { $sum: 1 } } },
  ]).session(session);
  const countByKind: Record<AchievementKind, number> = {
    campaign_levels: counts.find((item) => item._id === 'campaign')?.count ?? 0,
    daily_completions: counts.find((item) => item._id === 'daily')?.count ?? 0,
    challenge_completions: counts.find((item) => item._id === 'challenge')?.count ?? 0,
  };
  const unlocked: Array<{ achievementId: string; rewardCoins: number }> = [];
  for (const achievement of await Achievement.find({ active: true }).session(session).lean()) {
    const rule = achievement.rule as Rule;
    if (!rule || !supportedKinds.includes(rule.kind as AchievementKind) || !Number.isSafeInteger(rule.threshold) || (rule.threshold ?? 0) < 1) continue;
    if (countByKind[rule.kind as AchievementKind] < (rule.threshold ?? Number.MAX_SAFE_INTEGER)) continue;
    const current = await PlayerAchievement.findOne({ playerId, achievementId: achievement.achievementId }).session(session);
    if (current?.trust === 'server_verified') continue;
    if (current) { current.trust = 'server_verified'; current.achievedAt = new Date(); await current.save({ session }); }
    else await PlayerAchievement.create([{ playerId, achievementId: achievement.achievementId, trust: 'server_verified' }], { session });
    const rewardCoins = Number.isSafeInteger(rule.rewardCoins) && (rule.rewardCoins ?? 0) > 0 ? rule.rewardCoins! : 0;
    if (rewardCoins > 0) {
      const rewardKey = `achievement:${achievement.achievementId}`;
      const claimed = await RewardClaim.exists({ playerId, rewardType: 'achievement', rewardKey }).session(session);
      if (!claimed) {
        await applyWalletDelta({ playerId, amount: rewardCoins, type: 'reward', source: 'achievement', referenceId: achievement.achievementId, idempotencyKey: `achievement:${playerId}:${achievement.achievementId}`, session });
        await RewardClaim.create([{ playerId, rewardType: 'achievement', rewardKey, amount: rewardCoins, referenceId: achievement.achievementId }], { session });
      }
    }
    unlocked.push({ achievementId: achievement.achievementId, rewardCoins });
  }
  return unlocked;
}

export function getAchievementProgress(ruleValue: unknown, counts: Record<AchievementKind, number>) {
  const rule = ruleValue as Rule;
  if (!rule || !supportedKinds.includes(rule.kind as AchievementKind) || !Number.isSafeInteger(rule.threshold) || (rule.threshold ?? 0) < 1) return { current: 0, target: 0 };
  return { current: Math.min(counts[rule.kind as AchievementKind], rule.threshold!), target: rule.threshold! };
}
