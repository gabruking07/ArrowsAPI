import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { mergeProgressSnapshot } from './progress.js';

const snapshot = (values: Partial<Parameters<typeof mergeProgressSnapshot>[1]> = {}) => ({
  unlockedLevel: 1, completedLevels: 0, totalCleared: 0, hints: 0, loginStreakCount: 0, lastLoginClaimDate: null,
  perfectClears: 0, bestStreakAllTime: 0, challengesCompleted: 0, starsByLevel: {}, bestMovesByLevel: {},
  dailyCompletedDates: [], unlockedCosmetics: [], customLevels: [], settings: {}, updatedAt: '2026-01-01T00:00:00.000Z', ...values,
});

test('cloud conflict merge keeps monotonic progress and best level results', () => {
  const merged = mergeProgressSnapshot(snapshot({
    unlockedLevel: 18, completedLevels: 12, totalCleared: 44, hints: 4,
    starsByLevel: { '1': 2, '3': 1 }, bestMovesByLevel: { '1': 15, '3': 9 }, dailyCompletedDates: ['2026-01-01'],
  }), snapshot({
    unlockedLevel: 9, completedLevels: 8, totalCleared: 22, hints: 1,
    starsByLevel: { '1': 3, '2': 2 }, bestMovesByLevel: { '1': 11, '2': 6 }, dailyCompletedDates: ['2026-01-02'],
  }));
  assert.equal(merged.unlockedLevel, 18);
  assert.equal(merged.totalCleared, 44);
  assert.equal(merged.hints, 4);
  assert.deepEqual(merged.starsByLevel, { '1': 3, '2': 2, '3': 1 });
  assert.deepEqual(merged.bestMovesByLevel, { '1': 11, '2': 6, '3': 9 });
  assert.deepEqual(merged.dailyCompletedDates, ['2026-01-01', '2026-01-02']);
});

test('latest client settings win while a stale offline snapshot cannot revert them', () => {
  const current = snapshot({ settings: { theme: 'dark' }, updatedAt: '2026-02-01T12:00:00.000Z' });
  const stale = snapshot({ settings: { theme: 'light' }, updatedAt: '2026-01-01T12:00:00.000Z' });
  assert.deepEqual(mergeProgressSnapshot(current, stale).settings, { theme: 'dark' });
  const newer = snapshot({ settings: { theme: 'system' }, updatedAt: '2026-02-02T12:00:00.000Z' });
  assert.deepEqual(mergeProgressSnapshot(current, newer).settings, { theme: 'system' });
});

test('stored consumable balance and settings win when timestamps tie', () => {
  const stored = snapshot({
    hints: 4,
    settings: { theme: 'dark' },
    updatedAt: '2026-02-01T12:00:00.000Z',
  });
  const staleOffline = snapshot({
    hints: 1,
    settings: { theme: 'light' },
    updatedAt: '2026-02-01T12:00:00.000Z',
  });

  const merged = mergeProgressSnapshot(stored, staleOffline);
  assert.equal(merged.hints, 4);
  assert.deepEqual(merged.settings, { theme: 'dark' });
});

test('repeated sync snapshots do not duplicate custom levels', () => {
  const first = snapshot({ customLevels: [{ id: 'custom-1', title: 'First' }] });
  const second = snapshot({ customLevels: [{ id: 'custom-1', title: 'Updated' }] });
  assert.deepEqual(mergeProgressSnapshot(first, second).customLevels, [{ id: 'custom-1', title: 'Updated' }]);
});
