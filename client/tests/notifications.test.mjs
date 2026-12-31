import assert from 'node:assert/strict';
import { test } from 'node:test';

const scheduler = await import('../src/game/notifications/NotificationScheduler.ts');
const templates = await import('../src/game/notifications/NotificationTemplates.ts');
const preferences = await import('../src/game/notifications/NotificationPreferences.ts');
const { NotificationStorage } = await import('../src/game/notifications/NotificationStorage.ts');
const { NotificationService } = await import('../src/game/notifications/NotificationService.ts');
const router = await import('../src/game/notifications/NotificationRouter.ts');

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(String(key), String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function makeContext(overrides = {}) {
  return {
    todayKey: '2026-12-04',
    dailyRewardAvailableToday: false,
    lastLoginClaimDate: null,
    dailyCompletedDates: [],
    dailyChallengeStartDate: '2026-12-01',
    unfinishedLevel: null,
    ...overrides,
  };
}

function makePreferences(overrides = {}) {
  return { ...preferences.DEFAULT_NOTIFICATION_PREFERENCES, enabled: true, ...overrides };
}

test('inactivity templates include the requested copy and rotate deterministically by day', () => {
  assert.equal(templates.getNotificationTemplateOptions('inactive_24h')[0], 'New challenges await! 🧩');
  assert.equal(templates.getNotificationTemplateOptions('inactive_3d')[0], 'Can you escape? 🔥');
  assert.equal(templates.getNotificationTemplateOptions('inactive_7d')[0], 'Your next puzzle awaits!');
  assert.ok(templates.getNotificationTemplateOptions('inactive_24h').length > 1);
  assert.equal(
    templates.getNotificationTemplate('inactive_24h', '2026-12-04').body,
    templates.getNotificationTemplate('inactive_24h', '2026-12-04').body,
  );
});

test('inactivity reminders are scheduled for 24 hours, 3 days and 7 days after activity', () => {
  const now = new Date(2026, 11, 4, 10, 0, 0, 0);
  const result = scheduler.buildNotificationSchedule({
    context: makeContext(),
    preferences: makePreferences({ challengeReminders: false, dailyRewardReminders: false }),
    lastActiveAt: now.getTime(),
    now,
  });
  assert.deepEqual(result.map(({ category }) => category), ['inactive_24h', 'inactive_3d', 'inactive_7d']);
  assert.deepEqual(result.map(({ fireAt }) => fireAt.getTime() - now.getTime()), [86_400_000, 259_200_000, 604_800_000]);
  assert.equal(new Set(result.map(({ id }) => id)).size, result.length);
});

test('quiet hours defer notifications to 9 AM local time', () => {
  const now = new Date(2026, 11, 4, 22, 30, 0, 0);
  const result = scheduler.buildNotificationSchedule({
    context: makeContext(),
    preferences: makePreferences({ challengeReminders: false, dailyRewardReminders: false }),
    lastActiveAt: now.getTime(),
    now,
  });
  assert.ok(result.length > 0);
  for (const { fireAt } of result) {
    assert.equal(fireAt.getHours(), 9);
    assert.equal(fireAt.getMinutes(), 0);
  }
  assert.equal(result[0].category, 'inactive_24h');
  assert.equal(result[0].fireAt.getDate(), 6);
});

test('unfinished levels get a resume target and are disabled with gameplay reminders', () => {
  const now = new Date(2026, 11, 4, 10, 0, 0, 0);
  const target = { kind: 'campaign', levelNumber: 14 };
  const context = makeContext({ unfinishedLevel: target });
  const enabled = scheduler.buildNotificationSchedule({
    context,
    preferences: makePreferences({ challengeReminders: false, dailyRewardReminders: false }),
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(enabled[0].category, 'unfinished_level');
  assert.deepEqual(enabled[0].route, { kind: 'resume', target });
  const disabled = scheduler.buildNotificationSchedule({
    context,
    preferences: makePreferences({ gameplayReminders: false, challengeReminders: false, dailyRewardReminders: false }),
    lastActiveAt: now.getTime(),
    now,
  });
  assert.deepEqual(disabled, []);
});

test('daily rewards and challenge reminders are only generated when available', () => {
  const now = new Date(2026, 11, 4, 10, 0, 0, 0);
  const rewardPrefs = makePreferences({ gameplayReminders: false, challengeReminders: false });
  const reward = scheduler.buildNotificationSchedule({
    context: makeContext({ dailyRewardAvailableToday: true }),
    preferences: rewardPrefs,
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(reward.find(({ localDateKey }) => localDateKey === '2026-12-04')?.category, 'daily_reward');
  const unavailableToday = scheduler.buildNotificationSchedule({
    context: makeContext({ dailyRewardAvailableToday: false }),
    preferences: rewardPrefs,
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(unavailableToday.some(({ localDateKey }) => localDateKey === '2026-12-04'), false);
  assert.ok(unavailableToday.length > 0, 'future daily reward dates can be scheduled for their actual availability day');

  const challengePrefs = makePreferences({ gameplayReminders: false, dailyRewardReminders: false });
  const challenge = scheduler.buildNotificationSchedule({
    context: makeContext(),
    preferences: challengePrefs,
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(challenge[0].category, 'daily_challenge');
  const afterFeatureLaunch = scheduler.buildNotificationSchedule({
    context: makeContext({ dailyChallengeStartDate: '2027-01-01' }),
    preferences: challengePrefs,
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(afterFeatureLaunch[0].localDateKey, '2027-01-01');
  assert.deepEqual(scheduler.buildNotificationSchedule({
    context: makeContext({ dailyChallengeStartDate: '2027-02-01' }),
    preferences: challengePrefs,
    lastActiveAt: now.getTime(),
    now,
  }), []);
  const completedChallenge = scheduler.buildNotificationSchedule({
    context: makeContext({ dailyCompletedDates: ['2026-12-04'] }),
    preferences: challengePrefs,
    lastActiveAt: now.getTime(),
    now,
  });
  assert.equal(completedChallenge.some(({ localDateKey }) => localDateKey === '2026-12-04'), false);
});

test('the scheduler sends at most one promotional reminder per local date', () => {
  const now = new Date(2026, 11, 4, 10, 0, 0, 0);
  const result = scheduler.buildNotificationSchedule({
    context: makeContext({ dailyRewardAvailableToday: true }),
    preferences: makePreferences(),
    lastActiveAt: now.getTime(),
    now,
  });
  const days = result.map(({ localDateKey }) => localDateKey);
  assert.equal(new Set(days).size, days.length);
  assert.ok(result.every(({ fireAt }) => fireAt.getHours() < 21 && fireAt.getHours() >= 9));
});

test('notification preferences and unfinished-level state persist safely', () => {
  const backing = new MemoryStorage();
  const storage = new NotificationStorage(backing);
  const target = { kind: 'daily', dateKey: '2026-12-04' };
  storage.savePreferences({ ...preferences.DEFAULT_NOTIFICATION_PREFERENCES, enabled: true, vibration: false });
  storage.setUnfinishedLevel(target);
  storage.setLastActiveAt(1234);
  storage.markPermissionPrompted();
  assert.equal(storage.getPreferences().enabled, true);
  assert.equal(storage.getPreferences().vibration, false);
  assert.deepEqual(storage.getUnfinishedLevel(), target);
  assert.equal(storage.getLastActiveAt(), 1234);
  assert.equal(storage.wasPermissionPrompted(), true);
  storage.setUnfinishedLevel(null);
  assert.equal(storage.getUnfinishedLevel(), null);
});

test('notification taps route daily challenges and unfinished levels to their destinations', () => {
  assert.deepEqual(router.routeNotificationAction({ notification: { extra: {
    schemaVersion: 1,
    category: 'daily_challenge',
    localDateKey: '2026-12-04',
    route: { kind: 'screen', screen: 'DAILY' },
  } } }), { kind: 'screen', screen: 'DAILY' });

  const target = { kind: 'campaign', levelNumber: 27 };
  assert.deepEqual(router.routeNotificationAction({ notification: { extra: {
    schemaVersion: 1,
    category: 'unfinished_level',
    localDateKey: '2026-12-04',
    route: { kind: 'resume', target },
  } } }), { kind: 'resume', target });

  assert.equal(router.routeNotificationAction({ notification: { extra: { schemaVersion: 0 } } }), null);
});

class FakeProvider {
  available = true;
  permission = 'prompt';
  systemEnabled = true;
  requestCount = 0;
  pending = new Map();
  delivered = [];
  scheduledBatches = [];
  actionListeners = [];
  receivedListeners = [];
  isAvailable() { return this.available; }
  async checkPermission() { return this.permission; }
  async requestPermission() { this.requestCount += 1; this.permission = 'granted'; return this.permission; }
  async areEnabled() { return this.systemEnabled; }
  async schedule(items) {
    this.scheduledBatches.push([...items]);
    for (const item of items) this.pending.set(item.id, item);
  }
  async cancel(ids) { for (const id of ids) this.pending.delete(id); }
  async getPending() { return [...this.pending.keys()].map((id) => ({ id })); }
  async getDelivered() { return this.delivered; }
  async addActionListener(listener) { this.actionListeners.push(listener); return { remove: async () => { this.actionListeners = this.actionListeners.filter((item) => item !== listener); } }; }
  async addReceivedListener(listener) { this.receivedListeners.push(listener); return { remove: async () => { this.receivedListeners = this.receivedListeners.filter((item) => item !== listener); } }; }
  async removeDelivered(ids) { this.delivered = this.delivered.filter(({ id }) => !ids.includes(id)); }
}

test('service asks permission once, reschedules without duplicates and cancels on disable', async () => {
  const backing = new MemoryStorage();
  const storage = new NotificationStorage(backing);
  const provider = new FakeProvider();
  const service = new NotificationService(provider, storage);
  const context = makeContext();

  await service.start(() => context, () => undefined);
  assert.equal(await service.enable(context), 'enabled');
  assert.equal(provider.requestCount, 1);
  const firstIds = [...provider.pending.keys()];
  assert.ok(firstIds.length > 0);
  assert.equal(new Set(firstIds).size, firstIds.length);

  await service.onPlayerReturned(context);
  const rescheduledIds = [...provider.pending.keys()];
  assert.equal(new Set(rescheduledIds).size, rescheduledIds.length);
  assert.equal(rescheduledIds.length, firstIds.length);
  await service.updatePreference('sound', false, context);
  assert.equal(service.getPreferences().sound, false);
  await service.disable();
  assert.equal(provider.pending.size, 0);
  assert.equal(service.getPreferences().enabled, false);
  await service.stop();
  assert.equal(provider.actionListeners.length, 0);
  assert.equal(provider.receivedListeners.length, 0);
});

test('permission denial is remembered so later toggles do not repeat the OS prompt', async () => {
  const backing = new MemoryStorage();
  const storage = new NotificationStorage(backing);
  const provider = new FakeProvider();
  provider.requestPermission = async () => { provider.requestCount += 1; provider.permission = 'denied'; return 'denied'; };
  const service = new NotificationService(provider, storage);
  assert.equal(await service.enable(makeContext()), 'denied');
  assert.equal(await service.enable(makeContext()), 'denied');
  assert.equal(provider.requestCount, 1);
  assert.equal(service.getPreferences().enabled, false);
  assert.equal(provider.pending.size, 0);
});

test('fresh installs default to on while existing opt-outs stay off', () => {
  const backing = new MemoryStorage();
  const storage = new NotificationStorage(backing);
  assert.equal(storage.getPreferences().enabled, true);
  storage.savePreferences({ ...storage.getPreferences(), enabled: false });
  assert.equal(new NotificationStorage(backing).getPreferences().enabled, false);
});

test('default-on startup never requests permission before an explanation and user action', async () => {
  const provider = new FakeProvider();
  const storage = new NotificationStorage(new MemoryStorage());
  const service = new NotificationService(provider, storage);
  await service.start(() => makeContext(), () => undefined);
  await service.onPlayerReturned(makeContext());
  assert.equal(storage.getPreferences().enabled, true);
  assert.equal(provider.requestCount, 0);
  assert.equal(provider.pending.size, 0);
  await service.enable(makeContext());
  assert.equal(provider.requestCount, 1);
  assert.ok(provider.pending.size > 0);
  await service.stop();
});

test('default-on startup schedules immediately when Android permission is already granted', async () => {
  const provider = new FakeProvider();
  provider.permission = 'granted';
  const service = new NotificationService(provider, new NotificationStorage(new MemoryStorage()));
  await service.onPlayerReturned(makeContext());
  assert.equal(provider.requestCount, 0);
  assert.ok(provider.pending.size > 0);
  await service.disable();
  assert.equal(provider.pending.size, 0);
  await service.onPlayerReturned(makeContext());
  assert.equal(provider.pending.size, 0);
});
