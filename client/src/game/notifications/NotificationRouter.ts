import { NOTIFICATION_ROUTES } from './NotificationConfig.ts';
import type { ActionPerformed, LocalNotificationSchema } from '@capacitor/local-notifications';
import type { ChallengeModeId } from '../types.ts';
import type { NotificationCategory, NotificationLevelTarget, NotificationMetadata, NotificationRoute } from './NotificationTypes.ts';

const categories = new Set<NotificationCategory>([
  'inactive_24h', 'inactive_3d', 'inactive_7d', 'unfinished_level', 'daily_reward', 'daily_challenge',
]);

function validLevelTarget(value: unknown): value is NotificationLevelTarget {
  if (typeof value !== 'object' || value === null) return false;
  const target = value as Record<string, unknown>;
  if (target.kind === 'campaign') return Number.isInteger(target.levelNumber) && Number(target.levelNumber) >= 1;
  if (target.kind === 'daily') return typeof target.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(target.dateKey);
  return target.kind === 'challenge' && Number.isInteger(target.levelNumber) && Number(target.levelNumber) >= 1 &&
    (['LIMITED_MOVES', 'NO_HINTS', 'TIMER'] as ChallengeModeId[]).includes(target.mode as ChallengeModeId);
}

export function readNotificationMetadata(notification: Partial<LocalNotificationSchema> | undefined): NotificationMetadata | null {
  const payload = notification?.extra;
  if (typeof payload !== 'object' || payload === null) return null;
  const candidate = payload as Record<string, unknown>;
  if (candidate.schemaVersion !== 1 || typeof candidate.category !== 'string' ||
    !categories.has(candidate.category as NotificationCategory) ||
    typeof candidate.localDateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(candidate.localDateKey)) return null;

  const category = candidate.category as NotificationCategory;
  const incomingRoute = candidate.route;
  if (category === 'unfinished_level' && typeof incomingRoute === 'object' && incomingRoute !== null) {
    const route = incomingRoute as Record<string, unknown>;
    if (route.kind === 'resume' && validLevelTarget(route.target)) {
      return { schemaVersion: 1, category, localDateKey: candidate.localDateKey, route: { kind: 'resume', target: route.target } };
    }
  }
  const screen = NOTIFICATION_ROUTES[category];
  return { schemaVersion: 1, category, localDateKey: candidate.localDateKey, route: { kind: 'screen', screen } };
}

export function routeNotificationAction(action: ActionPerformed | { notification?: LocalNotificationSchema }): NotificationRoute | null {
  return readNotificationMetadata(action.notification)?.route ?? null;
}
