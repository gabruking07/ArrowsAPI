import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { SupportDiagnostics } from './supportDraft.ts';

export const SUPPORT_EMAIL = 'support@kenoratech.com';
export const OFFICIAL_WEBSITE = 'https://kenoratech.com';
// Keep the existing application ID and share/store destination.
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.arrows.puzzle';

interface AppSupportPlugin {
  getDeviceInfo(): Promise<{ androidVersion: string; deviceModel: string }>;
  openWebsite(options: { url: string }): Promise<void>;
  composeEmail(options: { subject: string; body: string }): Promise<void>;
  copyText(options: { text: string }): Promise<void>;
  shareLegalSource(): Promise<void>;
}

const AppSupport = registerPlugin<AppSupportPlugin>('AppSupport');

export function shareNativeLegalSource(): Promise<void> {
  return AppSupport.shareLegalSource();
}

export function getWebAppVersion(): string {
  return import.meta.env.APP_VERSION || 'Unknown';
}

export async function loadSupportDiagnostics(): Promise<SupportDiagnostics> {
  const diagnostics: SupportDiagnostics = { appVersion: getWebAppVersion(), buildNumber: null, androidVersion: null, deviceModel: null };
  if (!Capacitor.isNativePlatform()) return diagnostics;
  const results = await Promise.allSettled([
    App.getInfo(),
    Capacitor.getPlatform() === 'android' ? AppSupport.getDeviceInfo() : Promise.resolve(null),
  ]);
  if (results[0].status === 'fulfilled') {
    diagnostics.appVersion = results[0].value.version;
    diagnostics.buildNumber = results[0].value.build;
  }
  if (results[1].status === 'fulfilled' && results[1].value) {
    diagnostics.androidVersion = results[1].value.androidVersion;
    diagnostics.deviceModel = results[1].value.deviceModel;
  }
  return diagnostics;
}

export async function openExternalWebsite(url: string): Promise<void> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') throw new Error('Only secure website links are supported.');
  if (Capacitor.getPlatform() === 'android') {
    await AppSupport.openWebsite({ url });
    return;
  }
  // Synchronous opening here keeps the user gesture for browser popup protection.
  const opened = window.open(url, '_blank');
  if (!opened) throw new Error('The browser could not open this link.');
  opened.opener = null;
}

export async function openSupportEmail(subject: string, body: string): Promise<void> {
  if (Capacitor.getPlatform() === 'android') {
    await AppSupport.composeEmail({ subject, body });
    return;
  }
  window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function copySupportText(text: string): Promise<void> {
  if (Capacitor.getPlatform() === 'android') {
    await AppSupport.copyText({ text });
  } else {
    await navigator.clipboard.writeText(text);
  }
}
