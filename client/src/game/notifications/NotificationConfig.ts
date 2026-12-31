import type { NotificationCategory } from './NotificationTypes.ts';

export const NOTIFICATION_APP_NAME = 'Arrows Logic Escape';
export const NOTIFICATION_CHANNEL_SOUND = 'arrows_notification.wav';
export const NOTIFICATION_SMALL_ICON = 'ic_stat_arrows';
export const NOTIFICATION_LARGE_ICON = 'ic_notification_large';

export const NOTIFICATION_STORAGE_KEYS = {
  preferences: 'arrows_notifications_preferences_v1',
  permissionAsked: 'arrows_notifications_permission_asked_v1',
  lastActiveAt: 'arrows_notifications_last_active_v1',
  unfinishedLevel: 'arrows_notifications_unfinished_level_v1',
  planned: 'arrows_notifications_plan_v1',
  sentDays: 'arrows_notifications_sent_days_v1',
} as const;

export const NOTIFICATION_IDS = {
  base: 1_000_000_000,
  firstOwned: 1_020_000_000,
  lastOwned: 1_099_999_999,
  forLocalDate(dateKey: string): number {
    return this.base + Number(dateKey.replaceAll('-', ''));
  },
  isOwned(id: number): boolean {
    return Number.isInteger(id) && id >= this.firstOwned && id <= this.lastOwned;
  },
  dateFromId(id: number): string | null {
    if (!this.isOwned(id)) return null;
    const value = String(id - this.base);
    if (!/^\d{8}$/.test(value)) return null;
    return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  },
};

export const NOTIFICATION_RULES = {
  quietHoursStart: 21,
  quietHoursEnd: 9,
  unfinishedLevelDelayMs: 4 * 60 * 60 * 1000,
  dailyReminderHour: 18,
  scheduleHorizonDays: 30,
  maxRememberedSentDays: 60,
  inactiveReminders: [
    { category: 'inactive_24h', delayMs: 24 * 60 * 60 * 1000, priority: 0 },
    { category: 'inactive_3d', delayMs: 3 * 24 * 60 * 60 * 1000, priority: 0 },
    { category: 'inactive_7d', delayMs: 7 * 24 * 60 * 60 * 1000, priority: 0 },
  ] satisfies ReadonlyArray<{ category: NotificationCategory; delayMs: number; priority: number }>,
} as const;

export const NOTIFICATION_CHANNELS: Record<NotificationCategory, { baseId: string; name: string; description: string }> = {
  inactive_24h: { baseId: 'arrows_return', name: 'Puzzle reminders', description: 'Reminders when a new puzzle is waiting.' },
  inactive_3d: { baseId: 'arrows_return', name: 'Puzzle reminders', description: 'Reminders when a new puzzle is waiting.' },
  inactive_7d: { baseId: 'arrows_return', name: 'Puzzle reminders', description: 'Reminders when a new puzzle is waiting.' },
  unfinished_level: { baseId: 'arrows_gameplay', name: 'Gameplay reminders', description: 'Reminders for an unfinished level.' },
  daily_reward: { baseId: 'arrows_rewards', name: 'Daily reward reminders', description: 'Reminders when a daily login reward is available.' },
  daily_challenge: { baseId: 'arrows_challenges', name: 'Daily challenge reminders', description: 'Reminders about the daily puzzle.' },
};

export const NOTIFICATION_ROUTES: Record<NotificationCategory, 'HOME' | 'LEVELS' | 'DAILY' | 'CHALLENGES'> = {
  inactive_24h: 'HOME',
  inactive_3d: 'HOME',
  inactive_7d: 'HOME',
  unfinished_level: 'LEVELS',
  daily_reward: 'HOME',
  daily_challenge: 'DAILY',
};
