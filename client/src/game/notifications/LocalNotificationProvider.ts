import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type ActionPerformed, type LocalNotificationSchema, type NotificationChannel } from '@capacitor/local-notifications';
import { NOTIFICATION_APP_NAME, NOTIFICATION_CHANNELS, NOTIFICATION_CHANNEL_SOUND, NOTIFICATION_IDS, NOTIFICATION_LARGE_ICON, NOTIFICATION_SMALL_ICON } from './NotificationConfig';
import type { NotificationPermission, NotificationPreferences, ScheduledNotification } from './NotificationTypes';
import type { NotificationProvider } from './NotificationProvider';

function notificationChannelId(notification: ScheduledNotification, preferences: NotificationPreferences): string {
  const categoryChannel = NOTIFICATION_CHANNELS[notification.category];
  return `${categoryChannel.baseId}_s${Number(preferences.sound)}_v${Number(preferences.vibration)}`;
}

function permissionState(value: string): NotificationPermission {
  if (value === 'granted' || value === 'denied' || value === 'prompt-with-rationale') return value;
  return 'prompt';
}

export class LocalNotificationProvider implements NotificationProvider {
  isAvailable(): boolean {
    return Capacitor.getPlatform() === 'android';
  }

  async checkPermission(): Promise<NotificationPermission> {
    if (!this.isAvailable()) return 'denied';
    const status = await LocalNotifications.checkPermissions();
    return permissionState(status.display);
  }

  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isAvailable()) return 'denied';
    const status = await LocalNotifications.requestPermissions();
    return permissionState(status.display);
  }

  async areEnabled(): Promise<boolean> {
    if (!this.isAvailable()) return false;
    const status = await LocalNotifications.areEnabled();
    return status.value;
  }

  async schedule(notifications: readonly ScheduledNotification[], preferences: NotificationPreferences): Promise<void> {
    if (!notifications.length) return;
    const channels = new Map<string, NotificationChannel>();
    for (const notification of notifications) {
      const channel = NOTIFICATION_CHANNELS[notification.category];
      const id = notificationChannelId(notification, preferences);
      const soundAndVibrationName = preferences.sound
        ? preferences.vibration ? 'Sound and vibration' : 'Sound'
        : preferences.vibration ? 'Vibration' : 'Silent';
      channels.set(id, {
        id,
        name: `${channel.name} - ${soundAndVibrationName}`,
        description: channel.description,
        importance: 3,
        vibration: preferences.vibration,
        ...(preferences.sound ? { sound: NOTIFICATION_CHANNEL_SOUND } : {}),
      });
    }

    // Android notification channels are immutable after first creation. New
    // IDs reflect the current in-game sound/vibration switches.
    for (const channel of channels.values()) {
      await LocalNotifications.createChannel(channel).catch(() => {
        // Pre-Android 8 devices do not have notification channels.
      });
    }

    await LocalNotifications.schedule({
      notifications: notifications.map((notification) => ({
        id: notification.id,
        title: NOTIFICATION_APP_NAME,
        body: notification.body,
        schedule: { at: notification.fireAt, allowWhileIdle: false },
        channelId: notificationChannelId(notification, preferences),
        smallIcon: NOTIFICATION_SMALL_ICON,
        largeIcon: NOTIFICATION_LARGE_ICON,
        iconColor: '#7546F5',
        sound: preferences.sound ? NOTIFICATION_CHANNEL_SOUND : undefined,
        extra: {
          schemaVersion: 1,
          category: notification.category,
          localDateKey: notification.localDateKey,
          route: notification.route,
        },
        // Ordinary game reminders use inexact, battery-friendly alarms and
        // never ask for the exact-alarm access permission.
        isExactNotification: false,
        isExactMandatory: false,
      })),
    });
  }

  async cancel(ids: readonly number[]): Promise<void> {
    if (!ids.length || !this.isAvailable()) return;
    await LocalNotifications.cancel({ notifications: [...new Set(ids)].map((id) => ({ id })) });
  }

  async getPending(): Promise<readonly { id: number }[]> {
    if (!this.isAvailable()) return [];
    return (await LocalNotifications.getPending()).notifications.map(({ id }) => ({ id }));
  }

  async getDelivered(): Promise<readonly { id: number }[]> {
    if (!this.isAvailable()) return [];
    return (await LocalNotifications.getDeliveredNotifications()).notifications.map(({ id }) => ({ id }));
  }

  async addActionListener(listener: (action: ActionPerformed) => void) {
    return LocalNotifications.addListener('localNotificationActionPerformed', listener);
  }

  async addReceivedListener(listener: (notification: LocalNotificationSchema) => void) {
    return LocalNotifications.addListener('localNotificationReceived', listener);
  }

  async removeDelivered(ids: readonly number[]): Promise<void> {
    if (!ids.length || !this.isAvailable()) return;
    await LocalNotifications.removeDeliveredNotificationsById({ ids: [...new Set(ids)] });
  }

  isOwnedNotificationId(id: number): boolean {
    return NOTIFICATION_IDS.isOwned(id);
  }
}
