import { createHash } from 'node:crypto';
import { Router } from 'express';
import { RecordSession } from '../../database/record-store.js';
import { z } from 'zod';
import { DAILY_CHALLENGE_START_DATE, generateCampaignLevel, generateSingleDailyChallenge } from '../../../../src/game/puzzleGenerator.js';
import { RewardClaim, Wallet } from '../../database/models/Economy.js';
import { GameplayCompletion, GameplayRiskSignal, VerifiedProgress } from '../../database/models/Operations.js';
import { PlayerProgress } from '../../database/models/Player.js';
import { GameConfig } from '../../database/models/Content.js';
import { applyWalletDelta } from '../economy/wallet-ledger.js';
import { requirePlayer } from '../../middleware/player.js';
import { verifyExitSequence } from './verification.js';
import { evaluateServerAchievements } from '../achievement-service.js';
import { validateCustomLevel } from '../../../../src/game/puzzleGenerator.js';
import type { Arrow, PuzzleLevel } from '../../../../src/game/types.js';

export const gameplayRouter = Router();
const challengeModes = ['LIMITED_MOVES', 'NO_HINTS', 'TIMER'] as const;
const completionSchema = z.object({
  eventId: z.string().uuid(),
  mode: z.enum(['campaign', 'daily', 'challenge']),
  levelNumber: z.number().int().min(1).max(2_000).optional(),
  dailyDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  challengeMode: z.enum(challengeModes).optional(),
  generatorVersion: z.literal('arrows-v1').optional(),
  puzzleSeed: z.string().min(1).max(100).optional(),
  exitOrder: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)).min(1).max(2_000),
}).strict();

function isValidDateKey(value: string): boolean {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function puzzleFor(input: z.infer<typeof completionSchema>) {
  if (input.mode === 'daily') {
    if (input.levelNumber !== undefined || input.challengeMode !== undefined || !input.dailyDateKey) return null;
    const todayUtc = new Date().toISOString().slice(0, 10);
    if (!isValidDateKey(input.dailyDateKey) || input.dailyDateKey < DAILY_CHALLENGE_START_DATE || input.dailyDateKey > todayUtc) return null;
    const puzzleKey = `daily:${input.dailyDateKey}`;
    return { level: generateSingleDailyChallenge(input.dailyDateKey), puzzleKey, puzzleSeed: puzzleKey };
  }
  if (input.dailyDateKey !== undefined || input.levelNumber === undefined) return null;
  if (input.mode === 'campaign' && input.challengeMode !== undefined) return null;
  if (input.mode === 'challenge' && !input.challengeMode) return null;
  const level = generateCampaignLevel(input.levelNumber);
  const puzzleKey = input.mode === 'challenge' ? `challenge:${input.challengeMode}:${input.levelNumber}` : `campaign:${input.levelNumber}`;
  return { level, puzzleKey, puzzleSeed: puzzleKey };
}

export async function commitVerifiedCompletion(input: {
  playerId: string;
  eventId: string;
  mode: 'campaign' | 'daily' | 'challenge' | 'custom';
  puzzleKey: string;
  payloadHash: string;
  reward: number;
  dateKey?: string;
  generatorVersion?: string;
  puzzleSeed?: string;
}) {
  const session = new RecordSession();
  let balance = 0;
  let revision = 0;
  let duplicate = false;
  let granted = 0;
  let achievements: Array<{ achievementId: string; rewardCoins: number }> = [];
  try {
    await session.withTransaction(async () => {
      const priorEvent = await GameplayCompletion.findOne({ playerId: input.playerId, eventId: input.eventId }).session(session).lean();
      if (priorEvent) {
        if (priorEvent.payloadHash !== input.payloadHash) throw Object.assign(new Error('Completion event ID was reused with different evidence.'), { status: 409, code: 'IDEMPOTENCY_CONFLICT' });
        duplicate = true;
        const wallet = await Wallet.findOne({ playerId: input.playerId }).session(session).select('balance revision').lean();
        balance = wallet?.balance ?? 0; revision = wallet?.revision ?? 0;
        return;
      }
      const priorPuzzle = await GameplayCompletion.findOne({ playerId: input.playerId, puzzleKey: input.puzzleKey, status: 'verified' }).session(session).lean();
      if (priorPuzzle) {
        duplicate = true;
        granted = 0;
        const wallet = await Wallet.findOne({ playerId: input.playerId }).session(session).select('balance revision').lean();
        balance = wallet?.balance ?? 0; revision = wallet?.revision ?? 0;
        await GameplayCompletion.create([{ playerId: input.playerId, eventId: input.eventId, puzzleKey: input.puzzleKey, mode: input.mode, payloadHash: input.payloadHash, status: 'rejected', reward: 0, riskFlags: ['puzzle_reward_already_claimed'] }], { session });
        return;
      }

      const progress = input.mode === 'custom' ? null : await PlayerProgress.findOne({ playerId: input.playerId }).session(session).lean();
      if (input.mode === 'campaign') {
        const levelNumber = Number(input.puzzleKey.slice('campaign:'.length));
        const verifiedProgress = await VerifiedProgress.findOne({ playerId: input.playerId }).session(session).lean();
        let verifiedUnlockedLevel = verifiedProgress?.campaignUnlockedLevel;
        if (verifiedUnlockedLevel === undefined) {
          const legacyVerified = await GameplayCompletion.find({ playerId: input.playerId, mode: 'campaign', status: 'verified' }).select('puzzleKey').session(session).lean();
          const cleared = new Set(legacyVerified.map((item) => Number(item.puzzleKey.slice('campaign:'.length))).filter((level) => Number.isInteger(level) && level > 0));
          let nextLevel = 1;
          while (cleared.has(nextLevel)) nextLevel += 1;
          verifiedUnlockedLevel = nextLevel;
          await VerifiedProgress.updateOne({ playerId: input.playerId }, { $setOnInsert: { playerId: input.playerId, campaignUnlockedLevel: nextLevel, verifiedCampaignClears: cleared.size } }, { upsert: true, session });
        }
        const nextPlayableLevel = Math.max(verifiedUnlockedLevel, progress?.adminRestoredLevel ?? 1);
        if (levelNumber !== nextPlayableLevel) throw Object.assign(new Error('Complete the next verified campaign level first.'), { status: 409, code: 'LEVEL_NOT_UNLOCKED' });
      }

      const rewardClaimed = await RewardClaim.findOne({ playerId: input.playerId, rewardType: 'gameplay', rewardKey: input.puzzleKey }).session(session).lean();
      if (rewardClaimed) throw new Error('Gameplay reward ledger and completion records are inconsistent.');
      const rewardResult = input.reward > 0
        ? await applyWalletDelta({ playerId: input.playerId, amount: input.reward, type: 'reward', source: `gameplay:${input.mode}`, referenceId: input.puzzleKey, idempotencyKey: `gameplay:${input.playerId}:${input.puzzleKey}`, session })
        : { balance: (await Wallet.findOne({ playerId: input.playerId }).session(session).select('balance revision').lean())?.balance ?? 0, revision: (await Wallet.findOne({ playerId: input.playerId }).session(session).select('revision').lean())?.revision ?? 0, duplicate: false };
      balance = rewardResult.balance;
      revision = rewardResult.revision;
      granted = rewardResult.duplicate ? 0 : input.reward;
      await RewardClaim.create([{ playerId: input.playerId, rewardType: 'gameplay', rewardKey: input.puzzleKey, amount: granted, referenceId: input.mode }], { session });
      await GameplayCompletion.create([{ playerId: input.playerId, eventId: input.eventId, puzzleKey: input.puzzleKey, generatorVersion: input.generatorVersion ?? 'arrows-v1', puzzleSeed: input.puzzleSeed ?? input.puzzleKey, mode: input.mode, payloadHash: input.payloadHash, status: 'verified', reward: granted }], { session });

      if (input.mode === 'campaign') {
        const levelNumber = Number(input.puzzleKey.slice('campaign:'.length));
        await VerifiedProgress.updateOne({ playerId: input.playerId }, { $set: { updatedAt: new Date() }, $inc: { verifiedCampaignClears: 1 }, $max: { campaignUnlockedLevel: levelNumber + 1 } }, { upsert: true, session });
      }

      const set: Record<string, unknown> = { syncedAt: new Date() };
      if (input.mode === 'campaign') {
        const levelNumber = Number(input.puzzleKey.slice('campaign:'.length));
        const starsByLevel = { ...(progress?.starsByLevel as Record<string, number> | undefined) };
        starsByLevel[String(levelNumber)] = Math.max(starsByLevel[String(levelNumber)] ?? 0, 1);
        set.starsByLevel = starsByLevel;
        set.unlockedLevel = Math.max(progress?.unlockedLevel ?? 1, Math.min(2_000, levelNumber + 1));
        set.totalCleared = (progress?.totalCleared ?? 0) + 1;
        set.completedLevels = Object.keys(starsByLevel).length;
      } else if (input.mode === 'daily' && input.dateKey) {
        set.dailyCompletedDates = [...new Set([...(progress?.dailyCompletedDates ?? []), input.dateKey])].slice(-5_000);
        set.totalCleared = (progress?.totalCleared ?? 0) + 1;
      } else if (input.mode === 'challenge') {
        set.challengesCompleted = (progress?.challengesCompleted ?? 0) + 1;
        set.totalCleared = (progress?.totalCleared ?? 0) + 1;
      }
      if (input.mode !== 'custom') await PlayerProgress.updateOne({ playerId: input.playerId }, { $setOnInsert: { playerId: input.playerId }, $set: set }, { upsert: true, session });
      if (input.mode !== 'custom') achievements = await evaluateServerAchievements(input.playerId, session);
      const wallet = await Wallet.findOne({ playerId: input.playerId }).session(session).select('balance revision').lean();
      balance = wallet?.balance ?? 0; revision = wallet?.revision ?? 0;
    });
  } finally { await session.endSession(); }

  return { balance, revision, duplicate, reward: granted, achievements };
}

async function completeGenerated(playerId: string, input: z.infer<typeof completionSchema>) {
  const selected = puzzleFor(input);
  if (!selected) throw Object.assign(new Error('This puzzle or challenge date is not eligible for a server reward.'), { status: 422, code: 'GAMEPLAY_NOT_ELIGIBLE' });
  if (input.generatorVersion && input.generatorVersion !== 'arrows-v1' || input.puzzleSeed && input.puzzleSeed !== selected.puzzleSeed) throw Object.assign(new Error('Puzzle generator identity does not match the server.'), { status: 422, code: 'PUZZLE_IDENTITY_INVALID' });
  if (!verifyExitSequence(selected.level, input.exitOrder)) {
    const payloadHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    await GameplayRiskSignal.updateOne({ playerId, eventId: input.eventId, riskCode: 'invalid_completion_evidence' }, { $setOnInsert: { playerId, eventId: input.eventId, mode: input.mode, riskCode: 'invalid_completion_evidence', payloadHash } }, { upsert: true }).catch((error: unknown) => { if ((error as { code?: number }).code !== 11000) throw error; });
    throw Object.assign(new Error('The submitted clear does not match the generated puzzle.'), { status: 422, code: 'GAMEPLAY_NOT_VERIFIED' });
  }
  const puzzleKey = selected.puzzleKey;
  const mode = input.mode;
  const config = await GameConfig.findOne({ key: 'active' }).select('values.campaignLevelCoins values.dailyChallengeCoins values.challengeCoins').lean();
  const rewardValues = config?.values as { campaignLevelCoins?: unknown; dailyChallengeCoins?: unknown; challengeCoins?: unknown } | undefined;
  const configuredReward = mode === 'daily' ? rewardValues?.dailyChallengeCoins : mode === 'challenge' ? rewardValues?.challengeCoins : rewardValues?.campaignLevelCoins;
  const fallbackReward = mode === 'daily' ? 50 : mode === 'challenge' ? 40 : 15;
  const configured = Number.isSafeInteger(configuredReward) && Number(configuredReward) >= 0 && Number(configuredReward) <= 10_000 ? Number(configuredReward) : fallbackReward;
  // Challenge bonuses require server issued evidence of mode-specific conditions.
  const reward = mode === 'challenge' ? 0 : configured;
  const payloadHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const result = await commitVerifiedCompletion({ playerId, eventId: input.eventId, mode, puzzleKey, payloadHash, reward, dateKey: input.dailyDateKey, generatorVersion: 'arrows-v1', puzzleSeed: selected.puzzleSeed });
  return { verified: true, ...result, puzzleKey };
}

function gameplayIssue(error: unknown) {
  const issue = error as Error & { status?: number; code?: string };
  const status = issue.status || 503;
  return { status, code: issue.code || 'GAMEPLAY_COMPLETION_UNAVAILABLE', message: status < 500 ? issue.message : 'Gameplay completion could not be saved.' };
}

gameplayRouter.post('/gameplay/complete', requirePlayer, async (req, res) => {
  const parsed = completionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Gameplay completion details are invalid.' } });
  try { res.json({ data: await completeGenerated(req.player!.id, parsed.data) }); }
  catch (error) { const issue = gameplayIssue(error); res.status(issue.status).json({ error: { code: issue.code, message: issue.message } }); }
});

gameplayRouter.post('/gameplay/complete/batch', requirePlayer, async (req, res) => {
  const parsed = z.object({ events: z.array(completionSchema).min(1).max(20) }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Submit between one and twenty valid gameplay events.' } });
  const results: Array<Record<string, unknown>> = [];
  for (const event of parsed.data.events) {
    try { results.push({ eventId: event.eventId, status: 'verified', data: await completeGenerated(req.player!.id, event) }); }
    catch (error) {
      const issue = gameplayIssue(error);
      const retry = issue.status >= 500 || issue.code === 'LEVEL_NOT_UNLOCKED' || issue.code === 'WALLET_CONCURRENT_UPDATE';
      results.push({ eventId: event.eventId, status: retry ? 'retry' : 'rejected', error: { code: issue.code, message: issue.message } });
    }
  }
  const wallet = await Wallet.findOne({ playerId: req.player!.id }).select('balance debtBalance revision').lean();
  res.json({ data: { results, wallet: { balance: wallet?.balance ?? 0, debtBalance: wallet?.debtBalance ?? 0, revision: wallet?.revision ?? 0, authority: 'server' } } });
});

const customCompletionSchema = z.object({
  eventId: z.string().uuid(), mode: z.literal('custom'), customId: z.string().min(1).max(80),
  width: z.number().int().min(4).max(12), height: z.number().int().min(4).max(12),
  arrows: z.array(z.object({
    id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/), dir: z.enum(['N','S','E','W']), colorIndex: z.number().int().min(0).max(32),
    cells: z.array(z.object({ x: z.number().int().min(0).max(11), y: z.number().int().min(0).max(11) }).strict()).min(1).max(80),
  }).strict()).min(1).max(80),
  exitOrder: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,80}$/)).min(1).max(80),
}).strict();

function isValidCustomBoard(width: number, height: number, arrows: Arrow[]) {
  const occupied = new Set<string>();
  for (const arrow of arrows) {
    for (let index = 0; index < arrow.cells.length; index += 1) {
      const cell = arrow.cells[index]!;
      if (cell.x >= width || cell.y >= height) return false;
      const key = `${cell.x},${cell.y}`;
      if (occupied.has(key)) return false;
      occupied.add(key);
      const previous = arrow.cells[index - 1];
      if (previous && Math.abs(cell.x - previous.x) + Math.abs(cell.y - previous.y) !== 1) return false;
    }
  }
  return true;
}

gameplayRouter.post('/gameplay/custom-complete', requirePlayer, async (req, res) => {
  const parsed = customCompletionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Custom puzzle completion details are invalid.' } });
  const { eventId, customId, width, height, arrows, exitOrder } = parsed.data;
  const uniqueIds = new Set(arrows.map((arrow) => arrow.id));
  if (uniqueIds.size !== arrows.length || exitOrder.length !== arrows.length || !isValidCustomBoard(width, height, arrows)) return res.status(422).json({ error: { code: 'CUSTOM_PUZZLE_INVALID', message: 'Custom puzzle structure is invalid.' } });
  if (!validateCustomLevel(arrows, [], width, height).solvable) return res.status(422).json({ error: { code: 'CUSTOM_PUZZLE_INVALID', message: 'Custom puzzle is not solvable.' } });
  const level: PuzzleLevel = { levelNumber: 1, difficulty: 'easy', difficultyLabel: 'Easy', title: 'Custom', width, height, arrows, pillars: [], parMoves: arrows.length, solutionOrder: [] };
  if (!verifyExitSequence(level, exitOrder)) return res.status(422).json({ error: { code: 'GAMEPLAY_NOT_VERIFIED', message: 'The submitted clear does not match the custom puzzle.' } });
  const puzzleShape = arrows.map(({ id, dir, cells }) => ({ id, dir, cells }));
  const puzzleKey = `custom:${createHash('sha256').update(JSON.stringify({ width, height, arrows: puzzleShape })).digest('hex')}`;
  const payloadHash = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex');
  try {
    const result = await commitVerifiedCompletion({ playerId: req.player!.id, eventId, mode: 'custom', puzzleKey, payloadHash, reward: 0, generatorVersion: 'custom-v1', puzzleSeed: puzzleKey });
    return res.json({ data: { verified: true, ...result, puzzleKey, customId, rewardPolicy: 'no_coin_reward' } });
  } catch (error) {
    const issue = error as Error & { status?: number; code?: string };
    return res.status(issue.status || 503).json({ error: { code: issue.code || 'CUSTOM_COMPLETION_UNAVAILABLE', message: issue.message || 'Custom puzzle completion could not be saved.' } });
  }
});
