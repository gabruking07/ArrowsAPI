import { DAILY_STREAK_REWARDS } from '../types.ts';
import { NOTIFICATION_IDS, NOTIFICATION_RULES, NOTIFICATION_ROUTES } from './NotificationConfig.ts';
import { getNotificationTemplate } from './NotificationTemplates.ts';
import type { NotificationContext, NotificationPreferences, ScheduledNotification } from './NotificationTypes.ts';

export function getLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isQuietHours(date: Date): boolean {
  const hour = date.getHours();
  return hour >= NOTIFICATION_RULES.quietHoursStart || hour < NOTIFICATION_RULES.quietHoursEnd;
}

export function moveOutOfQuietHours(date: Date): Date {
  const allowed = new Date(date);
  if (allowed.getHours() < NOTIFICATION_RULES.quietHoursEnd) {
    allowed.setHours(NOTIFICATION_RULES.quietHoursEnd, 0, 0, 0);
  } else if (allowed.getHours() >= NOTIFICATION_RULES.quietHoursStart) {
    allowed.setDate(allowed.getDate() + 1);
    allowed.setHours(NOTIFICATION_RULES.quietHoursEnd, 0, 0, 0);
  }
  return allowed;
}

type Candidate = {
  category: ScheduledNotification['category'];
  fireAt: Date;
  priority: number;
  route: ScheduledNotification['route'];
};

function isNewerThanLastClaim(dateKey: string, lastClaimDate: string | null): boolean {
  return !lastClaimDate || dateKey > lastClaimDate;
}

export function buildNotificationSchedule(options: {
  context: NotificationContext;
  preferences: NotificationPreferences;
  lastActiveAt: number;
  now?: Date;
  sentDays?: readonly string[];
}): ScheduledNotification[] {
  const { context, preferences, lastActiveAt, sentDays = [] } = options;
  const now = options.now ? new Date(options.now) : new Date();
  if (!preferences.enabled) return [];

  const candidates: Candidate[] = [];
  const addCandidate = (category: Candidate['category'], requestedAt: Date, priority: number, route: Candidate['route']) => {
    const fireAt = moveOutOfQuietHours(requestedAt);
    if (fireAt.getTime() <= now.getTime()) return;
    if (requestedAt.getTime() <= now.getTime() && !isQuietHours(now)) return;
    if (sentDays.includes(getLocalDateKey(fireAt))) return;
    candidates.push({ category, fireAt, priority, route });
  };

  const activeAt = Number.isFinite(lastActiveAt) && lastActiveAt > 0 ? lastActiveAt : now.getTime();
  if (preferences.gameplayReminders) {
    for (const reminder of NOTIFICATION_RULES.inactiveReminders) {
      const category = reminder.category;
      const requestedAt = new Date(activeAt + reminder.delayMs);
      addCandidate(category, requestedAt, reminder.priority, { kind: 'screen', screen: NOTIFICATION_ROUTES[category] });
    }
  }

  if (preferences.gameplayReminders && context.unfinishedLevel) {
    addCandidate(
      'unfinished_level',
      new Date(activeAt + NOTIFICATION_RULES.unfinishedLevelDelayMs),
      1,
      { kind: 'resume', target: context.unfinishedLevel }
    );
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  for (let offset = 0; offset < NOTIFICATION_RULES.scheduleHorizonDays; offset += 1) {
    const reminderDate = new Date(today);
    reminderDate.setDate(reminderDate.getDate() + offset);
    reminderDate.setHours(NOTIFICATION_RULES.dailyReminderHour, 0, 0, 0);
    if (reminderDate.getTime() <= now.getTime()) continue;
    const dateKey = getLocalDateKey(reminderDate);

    if (preferences.dailyRewardReminders && DAILY_STREAK_REWARDS.some((reward) => reward > 0)) {
      const isAvailable = dateKey === context.todayKey
        ? context.dailyRewardAvailableToday
        : dateKey > context.todayKey && isNewerThanLastClaim(dateKey, context.lastLoginClaimDate);
      if (isAvailable) addCandidate('daily_reward', reminderDate, 2, { kind: 'screen', screen: 'HOME' });
    }

    const dailyChallengeAvailable = dateKey >= context.dailyChallengeStartDate &&
      !context.dailyCompletedDates.includes(dateKey);
    if (preferences.challengeReminders && dailyChallengeAvailable) {
      addCandidate('daily_challenge', reminderDate, 3, { kind: 'screen', screen: 'DAILY' });
    }
  }

  // All reminders are promotional. Keep one candidate per local delivery date,
  // choosing time-sensitive milestones before recurring daily prompts.
  const onePerDay = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const dayKey = getLocalDateKey(candidate.fireAt);
    const existing = onePerDay.get(dayKey);
    if (!existing || candidate.priority < existing.priority ||
      (candidate.priority === existing.priority && candidate.fireAt < existing.fireAt)) {
      onePerDay.set(dayKey, candidate);
    }
  }

  return [...onePerDay.entries()]
    .sort(([dayA], [dayB]) => dayA.localeCompare(dayB))
    .map(([localDateKey, candidate]) => ({
      id: NOTIFICATION_IDS.forLocalDate(localDateKey),
      category: candidate.category,
      localDateKey,
      fireAt: candidate.fireAt,
      ...getNotificationTemplate(candidate.category, localDateKey),
      route: candidate.route,
    }));
}

export class NotificationScheduler {
  build(options: Parameters<typeof buildNotificationSchedule>[0]): ScheduledNotification[] {
    return buildNotificationSchedule(options);
  }
}
