import type { ChallengeModeId, ScreenView } from '../types';

export type NotificationCategory =
  | 'inactive_24h'
  | 'inactive_3d'
  | 'inactive_7d'
  | 'unfinished_level'
  | 'daily_reward'
  | 'daily_challenge';

export type NotificationPreferences = {
  enabled: boolean;
  challengeReminders: boolean;
  dailyRewardReminders: boolean;
  gameplayReminders: boolean;
  sound: boolean;
  vibration: boolean;
};

export type NotificationPreferenceKey = Exclude<keyof NotificationPreferences, 'enabled'>;

export type NotificationLevelTarget =
  | { kind: 'campaign'; levelNumber: number }
  | { kind: 'daily'; dateKey: string }
  | { kind: 'challenge'; levelNumber: number; mode: Exclude<ChallengeModeId, 'NONE'> };

export type NotificationRoute =
  | { kind: 'screen'; screen: Extract<ScreenView, 'HOME' | 'LEVELS' | 'DAILY' | 'CHALLENGES'> }
  | { kind: 'resume'; target: NotificationLevelTarget };

export type NotificationMetadata = {
  schemaVersion: 1;
  category: NotificationCategory;
  localDateKey: string;
  route: NotificationRoute;
};

export type ScheduledNotification = {
  id: number;
  category: NotificationCategory;
  localDateKey: string;
  fireAt: Date;
  title: string;
  body: string;
  route: NotificationRoute;
};

export type StoredNotificationPlanItem = {
  id: number;
  category: NotificationCategory;
  localDateKey: string;
  fireAt: number;
};

export type NotificationContext = {
  todayKey: string;
  dailyRewardAvailableToday: boolean;
  lastLoginClaimDate: string | null;
  dailyCompletedDates: readonly string[];
  dailyChallengeStartDate: string;
  unfinishedLevel: NotificationLevelTarget | null;
};

export type NotificationPermission = 'prompt' | 'granted' | 'denied' | 'prompt-with-rationale';

export type NotificationDeviceStatus = {
  available: boolean;
  permission: NotificationPermission;
  systemEnabled: boolean;
};

export type NotificationEnableResult = 'enabled' | 'denied' | 'already-asked' | 'unavailable';

export type NotificationRouteHandler = (route: NotificationRoute) => void;
