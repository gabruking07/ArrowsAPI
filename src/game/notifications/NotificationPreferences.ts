import type { NotificationPreferenceKey, NotificationPreferences } from './NotificationTypes.ts';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: false,
  challengeReminders: true,
  dailyRewardReminders: true,
  gameplayReminders: true,
  sound: true,
  vibration: true,
};

export function normalizeNotificationPreferences(value: unknown): NotificationPreferences {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  const source = value as Record<string, unknown>;
  const normalize = (key: keyof NotificationPreferences) =>
    typeof source[key] === 'boolean' ? source[key] as boolean : DEFAULT_NOTIFICATION_PREFERENCES[key];
  return {
    enabled: normalize('enabled'),
    challengeReminders: normalize('challengeReminders'),
    dailyRewardReminders: normalize('dailyRewardReminders'),
    gameplayReminders: normalize('gameplayReminders'),
    sound: normalize('sound'),
    vibration: normalize('vibration'),
  };
}

export function updateNotificationPreference(
  preferences: NotificationPreferences,
  key: NotificationPreferenceKey,
  value: boolean
): NotificationPreferences {
  return { ...preferences, [key]: value };
}
