import { Capacitor, registerPlugin } from '@capacitor/core';
import type { FpsLimit } from './types';

interface FrameRatePlugin {
  setLimit(options: { fps: FpsLimit }): Promise<void>;
}

const FrameRate = registerPlugin<FrameRatePlugin>('FrameRate');

export function requestNativeFrameRate(fps: FpsLimit): void {
  if (!Capacitor.isNativePlatform()) return;
  void FrameRate.setLimit({ fps }).catch(() => {
    // The WebView still applies the animation cap if native display selection fails.
  });
}
