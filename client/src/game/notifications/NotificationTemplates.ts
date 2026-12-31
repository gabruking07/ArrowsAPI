import type { NotificationCategory } from './NotificationTypes.ts';
import { NOTIFICATION_APP_NAME } from './NotificationConfig.ts';

const TEMPLATES: Record<NotificationCategory, readonly string[]> = {
  inactive_24h: [
    'New challenges await! 🧩',
    'A fresh puzzle is ready when you are. 🧩',
    'Take a quick break with a new arrow puzzle. ✨',
  ],
  inactive_3d: [
    'Can you escape? 🔥',
    'Your next move could clear the board. 🔥',
    'The arrows are waiting for your next move. ➡️',
  ],
  inactive_7d: [
    'Your next puzzle awaits!',
    'Come back for another satisfying escape. 🧩',
    'A new path through the arrows is waiting. ✨',
  ],
  unfinished_level: [
    'Your unfinished level is ready when you are.',
    'Pick up where you left off and clear the board.',
    'One more move could get you closer to the exit.',
  ],
  daily_reward: [
    'Your daily coin reward is ready to claim. 🪙',
    'A daily reward is waiting in Arrows Logic Escape. 🎁',
    'Claim today’s coins and keep your streak going. ✨',
  ],
  daily_challenge: [
    'Today’s daily puzzle is ready. Can you clear it? 🧩',
    'A new daily challenge is waiting for you. 🔥',
    'Try today’s arrow puzzle and keep your streak alive. ➡️',
  ],
};

function daySeed(dateKey: string): number {
  return Number(dateKey.replaceAll('-', '')) || 0;
}

export function getNotificationTemplate(category: NotificationCategory, dateKey: string): { title: string; body: string } {
  const options = TEMPLATES[category];
  return {
    title: NOTIFICATION_APP_NAME,
    body: options[daySeed(dateKey) % options.length] ?? options[0],
  };
}

export function getNotificationTemplateOptions(category: NotificationCategory): readonly string[] {
  return TEMPLATES[category];
}
