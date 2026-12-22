import { Capacitor, registerPlugin } from '@capacitor/core';

interface PlayGamesPlugin {
  status(): Promise<{ available: boolean }>;
  authorization(options: { interactive: boolean }): Promise<{ code: string; appCheckToken: string }>;
}

const plugin = registerPlugin<PlayGamesPlugin>('ArrowsPlayGames');

export function usesPlayGamesSignIn(): boolean {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('ArrowsPlayGames');
}

let authorizationQueue: Promise<unknown> = Promise.resolve();
export function requestPlayGamesProof(interactive: boolean) {
  const attempt = authorizationQueue.then(async () => {
    if (!(await plugin.status()).available) throw new Error('Play Games is unavailable on this device.');
    return plugin.authorization({ interactive });
  });
  authorizationQueue = attempt.catch(() => undefined);
  return attempt;
}
