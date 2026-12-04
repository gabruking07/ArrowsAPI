import { storageRepository } from '../storage.mjs';
import { NOTIFICATION_STORAGE_KEYS, NOTIFICATION_RULES } from './NotificationConfig.ts';
import { DEFAULT_NOTIFICATION_PREFERENCES, normalizeNotificationPreferences } from './NotificationPreferences.ts';
import type { NotificationLevelTarget, NotificationPreferences, StoredNotificationPlanItem } from './NotificationTypes.ts';

type StorageLike = Pick<typeof storageRepository, 'getItem' | 'setItem' | 'removeItem'>;

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

function isValidTarget(value: unknown): value is NotificationLevelTarget {
  if (typeof value !== 'object' || value === null) return false;
  const target = value as Record<string, unknown>;
  if (target.kind === 'campaign' || target.kind === 'challenge') {
    return Number.isInteger(target.levelNumber) && Number(target.levelNumber) >= 1;
  }
  return target.kind === 'daily' && typeof target.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(target.dateKey);
}

export class NotificationStorage {
  private readonly storage: StorageLike;

  constructor(storage: StorageLike = storageRepository) {
    this.storage = storage;
  }

  getPreferences(): NotificationPreferences {
    return normalizeNotificationPreferences(parseJson(this.storage.getItem(NOTIFICATION_STORAGE_KEYS.preferences), DEFAULT_NOTIFICATION_PREFERENCES));
  }

  savePreferences(preferences: NotificationPreferences): void {
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.preferences, JSON.stringify(normalizeNotificationPreferences(preferences)));
  }

  wasPermissionPrompted(): boolean {
    return this.storage.getItem(NOTIFICATION_STORAGE_KEYS.permissionAsked) === 'true';
  }

  markPermissionPrompted(): void {
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.permissionAsked, 'true');
  }

  getLastActiveAt(): number | null {
    const parsed = Number(this.storage.getItem(NOTIFICATION_STORAGE_KEYS.lastActiveAt));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  setLastActiveAt(timestamp: number): void {
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.lastActiveAt, String(Math.max(0, Math.floor(timestamp))));
  }

  getUnfinishedLevel(): NotificationLevelTarget | null {
    const target = parseJson(this.storage.getItem(NOTIFICATION_STORAGE_KEYS.unfinishedLevel), null);
    return isValidTarget(target) ? target : null;
  }

  setUnfinishedLevel(target: NotificationLevelTarget | null): void {
    if (!target) {
      this.storage.removeItem(NOTIFICATION_STORAGE_KEYS.unfinishedLevel);
      return;
    }
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.unfinishedLevel, JSON.stringify(target));
  }

  getPlanned(): StoredNotificationPlanItem[] {
    const raw = parseJson<unknown>(this.storage.getItem(NOTIFICATION_STORAGE_KEYS.planned), []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item): item is StoredNotificationPlanItem =>
      typeof item === 'object' && item !== null &&
      Number.isInteger((item as StoredNotificationPlanItem).id) &&
      typeof (item as StoredNotificationPlanItem).category === 'string' &&
      typeof (item as StoredNotificationPlanItem).localDateKey === 'string' &&
      Number.isFinite((item as StoredNotificationPlanItem).fireAt)
    );
  }

  savePlanned(planned: readonly StoredNotificationPlanItem[]): void {
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.planned, JSON.stringify(planned));
  }

  getSentDays(): string[] {
    const parsed = parseJson<unknown>(this.storage.getItem(NOTIFICATION_STORAGE_KEYS.sentDays), []);
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((value): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)))].slice(-NOTIFICATION_RULES.maxRememberedSentDays)
      : [];
  }

  markSentDay(dateKey: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
    const days = [...new Set([...this.getSentDays(), dateKey])].slice(-NOTIFICATION_RULES.maxRememberedSentDays);
    this.storage.setItem(NOTIFICATION_STORAGE_KEYS.sentDays, JSON.stringify(days));
  }
}

export const notificationStorage = new NotificationStorage();
