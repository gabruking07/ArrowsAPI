# Local notification system

## Scope

Arrows Logic Escape currently sends on-device Android reminders through the official `@capacitor/local-notifications` Capacitor 8 plugin. Scheduling is local, works offline, and does not use Firebase, FCM, the game backend, or the admin panel.

## Architecture

The implementation lives in `src/game/notifications/`:

| Module | Responsibility |
| --- | --- |
| `NotificationService` | Coordinates preferences, app activity, scheduling, cancellation, delivery reconciliation, and tap events. |
| `NotificationScheduler` | Builds a deterministic, one-per-local-day plan and applies quiet hours. |
| `NotificationProvider` | Provider contract used by the service. |
| `LocalNotificationProvider` | Capacitor Android permissions, channels, schedule, cancel, and listeners. |
| `NotificationTemplates` | Message variants selected by local date. |
| `NotificationPreferences` | Defaults and normalization for user settings. |
| `NotificationRouter` | Validates notification metadata and maps taps to game destinations. |
| `NotificationStorage` | Persists settings, permission prompt state, activity time, active level, schedule plan, and sent dates. |
| `NotificationTypes` | Shared notification categories, routes, targets, and provider types. |
| `NotificationConfig` | App label, resource names, notification IDs, channels, quiet hours, delays, and routes. |

`src/game/notifications/index.ts` creates the app's local service instance. `App.tsx` supplies live game state, records unfinished levels, responds to foreground/background transitions, and routes notification taps. The Settings screen owns the permission explanation and exposes the notification preferences.

The provider interface is the boundary for another delivery provider. Future server-controlled delivery can share the service's categories, templates, preference model, and router while adding provider-neutral campaign and targeting operations where remote delivery needs them.

## Implemented reminders and scheduling

- **24 hours inactive:** “New challenges await! 🧩” plus two alternatives.
- **3 days inactive:** “Can you escape? 🔥” plus two alternatives.
- **7 days inactive:** “Your next puzzle awaits!” plus two alternatives.
- **Unfinished level:** scheduled four hours after the last activity, routes back into the saved campaign, daily, or challenge level.
- **Daily reward:** scheduled for 6 PM local time only on dates where the streak reward can be claimed. A reward already claimed today is not advertised as available today.
- **Daily challenge:** scheduled for 6 PM local time on or after the existing challenge start date, excluding completed dates.

One promotional reminder is selected per local calendar date. Time-sensitive inactivity milestones take priority, then unfinished levels, daily rewards, and daily challenges. Template choice is stable for a given category and date, so repeated reschedules do not change the copy for that day.

The scheduler keeps a 30-day horizon and rebuilds the plan when the player returns, changes notification preferences, claims a reward, completes a daily challenge, or starts/finishes a level. Returning cancels the app's prior pending IDs before scheduling the new plan. A persisted sent-date list and reconciliation against Android's pending and delivered notifications prevent duplicate reminders after process death.

All requested dates are converted to the device's local time. A requested reminder in the quiet window is moved to 9 AM; a reminder scheduled after 9 PM is moved to 9 AM the following morning. Quiet hours are 9 PM through 9 AM. Android may defer an inexact alarm, so the operating system or a device manufacturer's battery policy can still deliver it later than requested.

## Preferences and permissions

Preferences are saved with the game's local storage:

- Master notifications switch.
- Daily challenge reminders.
- Daily reward reminders.
- Gameplay reminders, including inactivity and unfinished-level reminders.
- Notification sound.
- Notification vibration.

The master switch first shows an in-game explanation, then requests Android's notification permission. The app persists that the OS prompt has been shown and will not repeatedly request permission after denial. If permission is denied or notifications are disabled in Android settings, scheduled notifications are cleared and Settings explains that system permission is needed. The player can manage permission from Android's app notification settings.

Disabling notifications cancels all app-owned pending notifications and removes app-owned delivered notifications. Sound and vibration use separate Android channel IDs because Android notification channel settings are immutable after channel creation; the game creates a channel variant when those preferences change. The player can also change channel behavior in Android settings.

## Android configuration

- The visible app name is `Arrows Logic Escape`.
- `res/drawable/ic_stat_arrows.xml` is the monochrome status-bar icon.
- `res/drawable-nodpi/ic_notification_large.png` uses the current full-colour launcher icon as the large notification image.
- `res/raw/arrows_notification.wav` is the short notification sound.
- Channels separate puzzle return, gameplay, daily reward, and daily challenge reminders, with sound/vibration variants.
- The existing `VIBRATE` permission is used for vibration.
- Plugin-provided notification and reboot permissions are retained. `SCHEDULE_EXACT_ALARM` is removed from the merged manifest. The provider also sets `isExactNotification: false`, `isExactMandatory: false`, and `allowWhileIdle: false`.
- The Capacitor plugin restores persisted alarms after device reboot. The app adds `MY_PACKAGE_REPLACED` to the plugin restore receiver so reminders are rearmed after an app update.

## Testing and verification

Automated scheduling, preferences, storage, service cancellation/rescheduling, duplicate prevention, permission denial, and template tests are in `tests/notifications.test.mjs`.

Run the checks with:

```sh
npm run lint
node --experimental-strip-types --test tests/notifications.test.mjs
npm run test:unit
npm run android:debug
```

On an Android emulator or device, also verify:

1. Enable notifications in Settings; confirm the explanation appears before Android's permission prompt.
2. Grant permission, verify a reminder is scheduled, then disable the master switch and confirm Android's pending notification list is clear of app-owned reminders.
3. Deny permission and enable again; confirm Android is not prompted a second time and Settings shows the permission guidance.
4. Exercise a notification while the game is foregrounded, backgrounded, and closed normally; confirm content, sound/vibration options, and notification tap destination.
5. Start a level, leave it unfinished for the configured delay, and tap its reminder to resume the same level. Complete it and confirm its reminder is removed.
6. Claim today's reward or complete today's daily challenge and confirm that same-day reminder no longer appears after the schedule refresh.
7. Change sound/vibration preferences, confirm the new channel variant is used, and verify no exact-alarm access screen or permission is requested.
8. Reboot the device and install an app update with future reminders pending; confirm the plugin restore receiver rearms them.
9. Turn off network access and repeat scheduling to confirm reminders still work offline.

## Android limitations

Android 13 and newer require `POST_NOTIFICATIONS` permission. Android 8 and newer use immutable notification channels, so the implementation creates channel IDs for preference variants. The app deliberately uses inexact alarms to avoid asking for exact-alarm access; delivery time can be delayed by Android Doze, battery optimizations, notification channel settings, or manufacturer-specific task management. Force-stopping an app from Android settings can prevent alarms from running until the app is opened again. A notification tap starts or resumes the Capacitor activity; game navigation completes after the app initializes.

The service reevaluates local-time rules whenever the app returns to the foreground. If the device time zone changes while the app remains closed, already-created OS alarm timestamps may not be rebuilt until the next foreground visit.

## Future Firebase and admin-panel integration

No remote provider or inactive integration placeholders are included. When remote notifications are approved for a later phase:

1. Define a provider-neutral campaign model and extend the provider contract for remote registration, delivery acknowledgement, and provider-specific cancellation.
2. Add a concrete `FirebaseNotificationProvider` behind the existing provider boundary. Keep local reminders available for offline use and define how local and remote campaign IDs avoid collisions.
3. Add server-side authorization for admin-controlled templates, scheduled campaigns, player targeting, and individual or bulk sends. Do not accept privileged send instructions from the game client.
4. Version and validate remote templates, categories, quiet-hour rules, and destination routes before delivery. Keep local fallback templates for offline use.
5. Add consent-aware notification analytics with delivery/open attribution, retention limits, and privacy documentation. Do not collect message content or targeting attributes beyond the approved analytics contract.
6. Add remote configuration only after server ownership, validation, rollout, and rollback behavior are defined. Preserve local user preferences and system permission as the final delivery gate.
7. Test provider token rotation, duplicate delivery, offline recovery, campaign cancellation, timezone changes, account changes, and cross-device targeting before enabling production sends.
