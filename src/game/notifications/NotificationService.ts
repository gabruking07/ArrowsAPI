import type { PluginListenerHandle } from '@capacitor/core';
import type { ActionPerformed, LocalNotificationSchema } from '@capacitor/local-notifications';
import { NOTIFICATION_IDS } from './NotificationConfig.ts';
import { getLocalDateKey, NotificationScheduler } from './NotificationScheduler.ts';
import { NotificationStorage, notificationStorage } from './NotificationStorage.ts';
import { routeNotificationAction } from './NotificationRouter.ts';
import type { NotificationContext, NotificationDeviceStatus, NotificationEnableResult, NotificationPreferenceKey, NotificationPreferences, NotificationRouteHandler, ScheduledNotification, StoredNotificationPlanItem } from './NotificationTypes.ts';
import type { NotificationContextProvider, NotificationProvider } from './NotificationProvider.ts';

export class NotificationService {
  private operation: Promise<unknown> = Promise.resolve();
  private contextProvider: NotificationContextProvider | null = null;
  private routeHandler: NotificationRouteHandler | null = null;
  private actionHandle: PluginListenerHandle | null = null;
  private receivedHandle: PluginListenerHandle | null = null;
  private readonly provider: NotificationProvider;
  private readonly storage: NotificationStorage;
  private readonly scheduler: NotificationScheduler;

  constructor(
    provider: NotificationProvider,
    storage: NotificationStorage = notificationStorage,
    scheduler: NotificationScheduler = new NotificationScheduler()
  ) {
    this.provider = provider;
    this.storage = storage;
    this.scheduler = scheduler;
  }

  getPreferences(): NotificationPreferences {
    return this.storage.getPreferences();
  }

  async getDeviceStatus(): Promise<NotificationDeviceStatus> {
    if (!this.provider.isAvailable()) return { available: false, permission: 'denied', systemEnabled: false };
    const permission = await this.provider.checkPermission().catch(() => 'denied' as const);
    const systemEnabled = permission === 'granted' && await this.provider.areEnabled().catch(() => false);
    return { available: true, permission, systemEnabled };
  }

  async start(contextProvider: NotificationContextProvider, onRoute: NotificationRouteHandler): Promise<void> {
    this.contextProvider = contextProvider;
    this.routeHandler = onRoute;
    if (!this.provider.isAvailable() || this.actionHandle) return;

    try {
      this.actionHandle = await this.provider.addActionListener((action) => this.handleAction(action));
      this.receivedHandle = await this.provider.addReceivedListener((notification) => this.handleReceived(notification));
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async stop(): Promise<void> {
    const handles = [this.actionHandle, this.receivedHandle];
    this.actionHandle = null;
    this.receivedHandle = null;
    await Promise.all(handles.filter((handle): handle is PluginListenerHandle => Boolean(handle)).map((handle) => handle.remove().catch(() => undefined)));
  }

  enable(context: NotificationContext): Promise<NotificationEnableResult> {
    return this.enqueue(async () => {
      if (!this.provider.isAvailable()) return 'unavailable';
      const decline = async (result: 'denied' | 'already-asked') => {
        this.storage.savePreferences({ ...this.storage.getPreferences(), enabled: false });
        await this.clearOwnedUnsafe();
        return result;
      };
      let permission = await this.provider.checkPermission().catch(() => 'denied' as const);
      if (permission !== 'granted') {
        if (this.storage.wasPermissionPrompted()) return decline(permission === 'denied' ? 'denied' : 'already-asked');
        this.storage.markPermissionPrompted();
        permission = await this.provider.requestPermission().catch(() => 'denied' as const);
        if (permission !== 'granted') return decline('denied');
      }
      if (!await this.provider.areEnabled().catch(() => false)) return decline('denied');

      this.storage.savePreferences({ ...this.storage.getPreferences(), enabled: true });
      this.storage.setLastActiveAt(Date.now());
      await this.rescheduleUnsafe(context);
      return 'enabled';
    });
  }

  disable(): Promise<void> {
    return this.enqueue(async () => {
      this.storage.savePreferences({ ...this.storage.getPreferences(), enabled: false });
      await this.clearOwnedUnsafe();
    });
  }

  updatePreference(key: NotificationPreferenceKey, value: boolean, context: NotificationContext): Promise<void> {
    return this.enqueue(async () => {
      this.storage.savePreferences({ ...this.storage.getPreferences(), [key]: value });
      await this.rescheduleUnsafe(context);
    });
  }

  onPlayerReturned(context: NotificationContext): Promise<void> {
    return this.enqueue(async () => {
      await this.reconcileDeliveredUnsafe();
      this.storage.setLastActiveAt(Date.now());
      await this.rescheduleUnsafe(context);
    });
  }

  onPlayerBackgrounded(context: NotificationContext): Promise<void> {
    return this.enqueue(async () => {
      this.storage.setLastActiveAt(Date.now());
      await this.rescheduleUnsafe(context);
    });
  }

  refresh(context: NotificationContext): Promise<void> {
    return this.enqueue(() => this.rescheduleUnsafe(context));
  }

  setUnfinishedLevel(target: NotificationContext['unfinishedLevel']): void {
    this.storage.setUnfinishedLevel(target);
  }

  private handleAction(action: ActionPerformed): void {
    this.storage.markSentDay(getLocalDateKey(new Date()));
    const route = routeNotificationAction(action);
    if (route) this.routeHandler?.(route);
    const context = this.contextProvider?.();
    if (context) void this.refresh(context);
  }

  private handleReceived(_notification: LocalNotificationSchema): void {
    this.storage.markSentDay(getLocalDateKey(new Date()));
    const context = this.contextProvider?.();
    if (context) void this.refresh(context);
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operation.then(operation, operation);
    this.operation = next.then(() => undefined, () => undefined);
    return next;
  }

  private async reconcileDeliveredUnsafe(): Promise<void> {
    const [pending, delivered] = await Promise.all([
      this.provider.getPending().catch(() => []),
      this.provider.getDelivered().catch(() => []),
    ]);
    const pendingIds = new Set(pending.map(({ id }) => id));
    const deliveredIds = new Set(delivered.map(({ id }) => id));
    const now = Date.now();
    for (const scheduled of this.storage.getPlanned()) {
      if (scheduled.fireAt > now || pendingIds.has(scheduled.id)) continue;
      this.storage.markSentDay(scheduled.localDateKey);
      if (deliveredIds.has(scheduled.id)) this.storage.markSentDay(getLocalDateKey(new Date()));
    }
  }

  private async clearOwnedUnsafe(): Promise<void> {
    const [pending, delivered] = await Promise.all([
      this.provider.getPending().catch(() => []),
      this.provider.getDelivered().catch(() => []),
    ]);
    const ids = [...new Set([
      ...this.storage.getPlanned().map(({ id }) => id),
      ...pending.map(({ id }) => id).filter((id) => NOTIFICATION_IDS.isOwned(id)),
    ])];
    await this.provider.cancel(ids);
    await this.provider.removeDelivered(delivered.map(({ id }) => id).filter((id) => NOTIFICATION_IDS.isOwned(id)));
    this.storage.savePlanned([]);
  }

  private async rescheduleUnsafe(context: NotificationContext): Promise<void> {
    if (!this.provider.isAvailable()) return;
    const preferences = this.storage.getPreferences();
    const [permission, systemEnabled, pending, delivered] = await Promise.all([
      this.provider.checkPermission().catch(() => 'denied' as const),
      this.provider.areEnabled().catch(() => false),
      this.provider.getPending().catch(() => []),
      this.provider.getDelivered().catch(() => []),
    ]);

    const pendingIds = new Set(pending.map(({ id }) => id));
    const deliveredIds = new Set(delivered.map(({ id }) => id));
    const now = Date.now();
    for (const planned of this.storage.getPlanned()) {
      if (planned.fireAt > now || pendingIds.has(planned.id)) continue;
      this.storage.markSentDay(planned.localDateKey);
      if (deliveredIds.has(planned.id)) this.storage.markSentDay(getLocalDateKey(new Date()));
    }

    const ownedPendingIds = pending.map(({ id }) => id).filter((id) => NOTIFICATION_IDS.isOwned(id));
    const knownIds = this.storage.getPlanned().map(({ id }) => id);
    await this.provider.cancel([...new Set([...knownIds, ...ownedPendingIds])]);

    if (!preferences.enabled || permission !== 'granted' || !systemEnabled) {
      this.storage.savePlanned([]);
      return;
    }

    const nowDate = new Date();
    const lastActiveAt = this.storage.getLastActiveAt() ?? nowDate.getTime();
    const plan = this.scheduler.build({
      context,
      preferences,
      lastActiveAt,
      now: nowDate,
      sentDays: this.storage.getSentDays(),
    });
    await this.provider.schedule(plan, preferences);
    this.storage.savePlanned(plan.map((item): StoredNotificationPlanItem => ({
      id: item.id,
      category: item.category,
      localDateKey: item.localDateKey,
      fireAt: item.fireAt.getTime(),
    })));
  }
}
