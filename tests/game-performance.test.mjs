import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});

const game = await vite.ssrLoadModule('/src/game/puzzleGenerator.ts');
const levelLoader = await vite.ssrLoadModule('/src/game/campaignPrewarm.ts');
const animation = await vite.ssrLoadModule('/src/game/animation.ts');

after(async () => {
  await vite.close();
});

test('gameplay easing starts and ends at rest with smooth monotonic progress', () => {
  assert.equal(animation.easeInOutCubic(0), 0);
  assert.equal(animation.easeInOutCubic(0.5), 0.5);
  assert.equal(animation.easeInOutCubic(1), 1);
  assert.equal(animation.easeInOutCubic(-1), 0);
  assert.equal(animation.easeInOutCubic(2), 1);

  let previous = 0;
  for (let step = 1; step <= 100; step += 1) {
    const eased = animation.easeInOutCubic(step / 100);
    assert.ok(eased >= previous, 'easing never reverses during a successful escape');
    previous = eased;
  }
});

test('blocked-arrow recoil springs back to rest without unbounded displacement', () => {
  assert.equal(animation.getRecoilDistance(0), 0);
  assert.ok(animation.getRecoilDistance(0.2) < 0, 'initial impulse pulls away from the blocker');
  assert.ok(animation.getRecoilDistance(0.5) > 0, 'spring settles with a small forward rebound');
  assert.ok(Math.abs(animation.getRecoilDistance(1)) < 1e-12);

  for (let step = 0; step <= 100; step += 1) {
    assert.ok(Math.abs(animation.getRecoilDistance(step / 100)) <= 0.48);
  }
});

test('occupancy lookup identifies a blocker and frees the ray after its removal', () => {
  const first = {
    id: 'first',
    cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }],
    dir: 'E',
    colorIndex: 0,
  };
  const blocker = {
    id: 'blocker',
    cells: [{ x: 3, y: 1 }, { x: 4, y: 1 }],
    dir: 'E',
    colorIndex: 1,
  };
  const blockedArrows = [first, blocker];
  const blockedGrid = game.buildArrowOccupancyGrid(blockedArrows, [], 5, 3);

  assert.deepEqual(
    game.checkArrowStatus(first, blockedArrows, [], 5, 3, blockedGrid),
    {
      free: false,
      blockerCell: { x: 3, y: 1 },
      blockedByArrowId: 'blocker',
    }
  );

  const remaining = [first];
  const clearGrid = game.buildArrowOccupancyGrid(remaining, [], 5, 3);
  assert.equal(game.checkArrowStatus(first, remaining, [], 5, 3, clearGrid).free, true);
});

test('campaign generation keeps its deterministic solution order clearable', () => {
  const level = game.generateCampaignLevelUncached(1);
  const remaining = [...level.arrows];

  for (const arrowId of level.solutionOrder) {
    const index = remaining.findIndex((arrow) => arrow.id === arrowId);
    assert.notEqual(index, -1, `solution arrow ${arrowId} exists`);
    const arrow = remaining[index];
    const grid = game.buildArrowOccupancyGrid(
      remaining,
      level.pillars,
      level.width,
      level.height
    );
    assert.equal(
      game.checkArrowStatus(
        arrow,
        remaining,
        level.pillars,
        level.width,
        level.height,
        grid
      ).free,
      true,
      `solution arrow ${arrowId} is clearable`
    );
    remaining.splice(index, 1);
  }

  assert.equal(remaining.length, 0);
});

test('uncached campaign levels can populate the main-thread cache', () => {
  const level = game.generateCampaignLevelUncached(1);
  game.cacheCampaignLevel(level);

  assert.equal(game.isCampaignLevelCached(level.levelNumber), true);
  assert.strictEqual(game.generateCampaignLevel(level.levelNumber), level);
});

test('worker-generated daily challenges preserve the date key and cache result', () => {
  const dateKey = '2026-12-03';
  const level = game.generateSingleDailyChallengeUncached(dateKey);
  game.cacheDailyChallengeLevel(level);

  assert.equal(level.dailyDateKey, dateKey);
  assert.equal(game.isDailyChallengeCached(dateKey), true);
  assert.strictEqual(game.generateSingleDailyChallenge(dateKey), level);
});

test('campaign and daily loaders accept worker responses and cache the result', async () => {
  const originalWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const workers = [];

  class FakeWorker {
    listeners = new Map();
    terminated = false;

    constructor() {
      workers.push(this);
      queueMicrotask(() => {
        this.listeners.get('message')?.({
          data: { type: 'ready', requestId: 0 },
        });
      });
    }

    addEventListener(type, listener) {
      this.listeners.set(type, listener);
    }

    postMessage(request) {
      queueMicrotask(() => {
        const level =
          request.kind === 'campaign'
            ? game.generateCampaignLevelUncached(request.levelNumber)
            : game.generateSingleDailyChallengeUncached(request.dateKey);
        this.listeners.get('message')?.({
          data: { requestId: request.requestId, level, computeMs: 1 },
        });
      });
    }

    terminate() {
      this.terminated = true;
    }
  }

  Object.defineProperty(globalThis, 'Worker', {
    configurable: true,
    writable: true,
    value: FakeWorker,
  });

  try {
    const campaign = await levelLoader.generateCampaignLevelInBackground(5);
    const daily = await levelLoader.generateDailyChallengeInBackground('2026-12-05');

    assert.equal(campaign.levelNumber, 5);
    assert.equal(game.isCampaignLevelCached(5), true);
    assert.equal(daily.dailyDateKey, '2026-12-05');
    assert.equal(game.isDailyChallengeCached('2026-12-05'), true);
    assert.equal(workers.length, 1);
    assert.equal(workers[0].terminated, false);
  } finally {
    if (originalWorker) {
      Object.defineProperty(globalThis, 'Worker', originalWorker);
    } else {
      delete globalThis.Worker;
    }
  }
});
