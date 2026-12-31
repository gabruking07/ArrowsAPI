import type { PluginListenerHandle } from '@capacitor/core';
import type { ActionPerformed, LocalNotificationSchema } from '@capacitor/local-notifications';
import type { NotificationContext, NotificationPermission, NotificationPreferences, ScheduledNotification } from './NotificationTypes';

export interface NotificationProvider {
  isAvailable(): boolean;
  checkPermission(): Promise<NotificationPermission>;
  requestPermission(): Promise<NotificationPermission>;
  areEnabled(): Promise<boolean>;
  schedule(notifications: readonly ScheduledNotification[], preferences: NotificationPreferences): Promise<void>;
  cancel(ids: readonly number[]): Promise<void>;
  getPending(): Promise<readonly { id: number }[]>;
  getDelivered(): Promise<readonly { id: number }[]>;
  addActionListener(listener: (action: ActionPerformed) => void): Promise<PluginListenerHandle>;
  addReceivedListener(listener: (notification: LocalNotificationSchema) => void): Promise<PluginListenerHandle>;
  removeDelivered(ids: readonly number[]): Promise<void>;
}

export type NotificationContextProvider = () => NotificationContext;
