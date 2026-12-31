import React, { useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import { getTranslations } from '../game/i18n';
import type { AppLanguage } from '../game/types';

export const NotificationPermissionDialog: React.FC<{ language: AppLanguage; onAllow: () => void; onDismiss: () => void }> = ({ language, onAllow, onDismiss }) => {
  const t = getTranslations(language);
  const allowRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    allowRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div role="dialog" aria-modal="true" aria-labelledby="notification-rationale-title" onKeyDown={(event) => {
    if (event.key === 'Escape') { event.preventDefault(); onDismiss(); }
    if (event.key === 'Tab') {
      const buttons = event.currentTarget.querySelectorAll('button');
      const target = event.shiftKey ? buttons[0] : buttons[buttons.length - 1];
      if (document.activeElement === target) { event.preventDefault(); (event.shiftKey ? buttons[buttons.length - 1] : buttons[0])?.focus(); }
    }
  }} className="absolute inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center p-5">
    <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-violet-100 dark:border-slate-700 p-5 shadow-2xl flex flex-col gap-4">
      <div className="flex items-center gap-3"><Bell className="w-5 h-5 text-violet-600 dark:text-violet-400" /><h3 id="notification-rationale-title" className="font-display text-lg font-bold text-slate-950 dark:text-white">{t.notificationsTitle}</h3></div>
      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{t.notificationPermissionRationale}</p>
      <div className="flex gap-2">
        <button type="button" onClick={onDismiss} className="flex-1 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold">{t.cancel}</button>
        <button ref={allowRef} type="button" onClick={onAllow} className="flex-1 h-11 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">{t.notificationEnableButton}</button>
      </div>
    </div>
  </div>;
};
