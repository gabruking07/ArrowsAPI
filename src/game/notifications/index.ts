import { LocalNotificationProvider } from './LocalNotificationProvider';
import { NotificationService } from './NotificationService';

export { LocalNotificationProvider } from './LocalNotificationProvider';
export * from './NotificationConfig';
export * from './NotificationPreferences';
export * from './NotificationScheduler';
export * from './NotificationService';
export * from './NotificationStorage';
export * from './NotificationTemplates';
export * from './NotificationRouter';
export type * from './NotificationTypes';
export type { NotificationProvider } from './NotificationProvider';

export const notificationService = new NotificationService(new LocalNotificationProvider());
