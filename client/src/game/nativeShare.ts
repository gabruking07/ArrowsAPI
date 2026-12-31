import { Capacitor, registerPlugin } from '@capacitor/core';

type NativeSharePlugin = {
  share(options: {
    title: string;
    text: string;
    url: string;
    chooserTitle: string;
  }): Promise<void>;
};

const NativeShare = registerPlugin<NativeSharePlugin>('NativeShare');

export async function openNativeShareSheet(options: {
  title: string;
  text: string;
  url: string;
}): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return false;
  await NativeShare.share({ ...options, chooserTitle: 'Sharing link' });
  return true;
}
