import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { generateCampaignLevelUncached, generateSingleDailyChallengeUncached } from '../../../../client/src/game/puzzleGenerator.js';
import type { PuzzleLevel } from '../../../../client/src/game/types.js';
import { verifyExitSequence } from './verification.js';

test('server verifier accepts generated campaign and dated challenge solution orders', () => {
  const campaign = generateCampaignLevelUncached(1);
  assert.equal(verifyExitSequence(campaign, campaign.solutionOrder), true);
  const daily = generateSingleDailyChallengeUncached('2026-12-01');
  assert.equal(verifyExitSequence(daily, daily.solutionOrder), true);
});

test('server verifier rejects duplicate, missing, and blocked arrow exits', () => {
  const level = generateCampaignLevelUncached(1);
  assert.equal(verifyExitSequence(level, [...level.solutionOrder, level.solutionOrder[0]!]), false);
  assert.equal(verifyExitSequence(level, level.solutionOrder.slice(1)), false);
  const blockedPuzzle: PuzzleLevel = {
    levelNumber: 1, difficulty: 'easy', difficultyLabel: 'Easy', title: 'Blocked', width: 3, height: 3,
    pillars: [], parMoves: 2, solutionOrder: ['b', 'a'],
    arrows: [
      { id: 'a', cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }], dir: 'E', colorIndex: 0 },
      { id: 'b', cells: [{ x: 2, y: 0 }, { x: 2, y: 1 }], dir: 'S', colorIndex: 1 },
    ],
  };
  assert.equal(verifyExitSequence(blockedPuzzle, ['b', 'a']), true);
  assert.equal(verifyExitSequence(blockedPuzzle, ['a', 'b']), false);
});
