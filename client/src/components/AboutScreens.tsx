import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowLeft, ChevronRight, Code, Copy, ExternalLink, FileText, Globe, Mail, Share2, ShieldCheck, Star } from 'lucide-react';
import { PhoneShell } from './PhoneShell';
import { getTranslations } from '../game/i18n';
import type { AppLanguage } from '../game/types';
import { sound } from '../game/sound';
import { ABOUT_DESCRIPTION, ABOUT_LABELS, TERMS_SECTIONS, TERMS_UPDATED_AT, type AboutPage } from '../game/aboutContent';
import { copySupportText, getWebAppVersion, loadSupportDiagnostics, OFFICIAL_WEBSITE, openExternalWebsite, openSupportEmail, PLAY_STORE_URL, shareNativeLegalSource, SUPPORT_EMAIL } from '../game/appSupport';
import { createSupportDraft, SUPPORT_CATEGORIES, type SupportCategory, type SupportDiagnostics } from '../game/supportDraft';

const API_BASE_URL = (import.meta.env.VITE_ARROWS_API_URL as string | undefined)?.trim().replace(/\/$/, '') || '';
const PRIVACY_POLICY_URL = (import.meta.env.VITE_PRIVACY_POLICY_URL as string | undefined)?.trim() || (API_BASE_URL ? `${API_BASE_URL}/privacy-policy` : '');
const ACCOUNT_DELETION_URL = API_BASE_URL ? `${API_BASE_URL}/delete-account` : '';

interface AboutSettingsScreenProps {
  language: AppLanguage;
  page: AboutPage;
  playerId: string | null;
  onNavigate: (page: AboutPage) => void;
  onShareApp: () => void;
  onBack: () => void;
}

export const AboutSettingsScreen: React.FC<AboutSettingsScreenProps> = ({ language, page, playerId, onNavigate, onShareApp, onBack }) => {
  const t = getTranslations(language);
  const labels = ABOUT_LABELS[language];
  const [diagnostics, setDiagnostics] = useState<SupportDiagnostics>({ appVersion: getWebAppVersion(), buildNumber: null, androidVersion: null, deviceModel: null });
  const [notice, setNotice] = useState('');
  const mounted = useRef(true);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mounted.current = true;
    void loadSupportDiagnostics().then((info) => { if (mounted.current) setDiagnostics(info); });
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    setNotice('');
    scrollRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [page]);

  const openWebsite = (url: string) => {
    sound.playClick();
    void openExternalWebsite(url).catch(() => {
      if (mounted.current) setNotice(`Unable to open a browser. You can copy this address: ${url}`);
    });
  };

  const row = (icon: React.ReactNode, label: string, action: () => void) => (
    <button type="button" onClick={() => { sound.playClick(); action(); }} className="w-full min-h-11 px-0.5 flex items-center gap-2.5 text-left text-[13px] text-slate-800 dark:text-slate-100 hover:text-violet-700 dark:hover:text-violet-300 transition-colors cursor-pointer">
      <span className="w-4 h-4 shrink-0 text-slate-700 dark:text-slate-300">{icon}</span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
    </button>
  );
  const title = page === 'main' ? t.aboutLabel : page === 'support' ? labels.contact : page === 'privacy' ? t.privacyPolicy : page === 'terms' ? labels.terms : 'Third-party legal notices';

  return (
    <PhoneShell showWaves={false}>
      <div className="flex-1 flex flex-col min-h-0 animate-screen-enter-right" style={{ paddingTop: 'env(safe-area-inset-top, 0px)', paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <header className="min-h-12 px-4 flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => { sound.unlockAndSyncMusic(); sound.playClick(); onBack(); }} aria-label={t.back} className="w-11 h-11 -ml-2 rounded-full text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <h2 ref={headingRef} tabIndex={-1} className="text-sm font-semibold text-slate-950 dark:text-white outline-none">{title}</h2>
        </header>

        <main key={page} ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 animate-screen-enter-right">
          {page === 'main' && <>
            <section className="flex flex-col items-center text-center pt-3 pb-4">
              <div className="w-20 h-20 rounded-2xl bg-slate-950 flex items-center justify-center overflow-hidden">
                <img src="/assets/arrows/app-icon.png" alt="Arrows Logic Escape app icon" className="w-full h-full p-1.5 object-contain" />
              </div>
              <h1 className="mt-2 font-display text-lg font-semibold leading-tight text-slate-950 dark:text-white">Arrows Logic Escape</h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Think. Unblock. Escape.</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{labels.version} {diagnostics.appVersion}</p>
              <p className="mt-5 max-w-[520px] text-xs leading-relaxed text-slate-700 dark:text-slate-300">{ABOUT_DESCRIPTION}</p>
            </section>
            <div className="border-t border-slate-200 dark:border-slate-800" />
            <div className="py-3 flex items-start gap-2.5 text-[13px] text-slate-800 dark:text-slate-100">
              <Code className="w-4 h-4 mt-0.5 shrink-0 text-slate-700 dark:text-slate-300" />
              <div><p>{labels.developedBy}</p><p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{labels.publishedBy}</p></div>
            </div>
            <nav aria-label="About links" className="pb-2">
              {row(<Globe className="w-4 h-4" />, labels.website, () => openWebsite(OFFICIAL_WEBSITE))}
              {row(<Mail className="w-4 h-4" />, labels.contact, () => onNavigate('support'))}
              {row(<ShieldCheck className="w-4 h-4" />, t.privacyPolicy, () => onNavigate('privacy'))}
              {row(<FileText className="w-4 h-4" />, labels.terms, () => onNavigate('terms'))}
              {row(<Star className="w-4 h-4" />, labels.rate, () => openWebsite(PLAY_STORE_URL))}
              {row(<Share2 className="w-4 h-4" />, labels.share, onShareApp)}
            </nav>
            <footer className="border-t border-slate-200 dark:border-slate-800 pt-4 pb-1 text-center text-[11px] text-slate-500 dark:text-slate-400">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{labels.developedBy}</p>
              <p className="mt-1">{labels.publishedBy}</p>
              <p className="mt-1">{labels.footer}</p>
              <p className="mt-1">© {new Date().getFullYear()} KenoraTech. {labels.allRights}</p>
            </footer>
          </>}

          {page === 'support' && <SupportPanel diagnostics={diagnostics} playerId={playerId} openWebsite={openWebsite} />}

          {page === 'privacy' && <article className="select-text space-y-3 pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.privacyUpdated}</p>
            <p>{t.privacySummary}</p>
            {[
              [t.privacySectionDataTitle, t.privacySectionDataBody],
              [t.privacySectionAccountTitle, t.privacySectionAccountBody],
              [t.privacySectionAdsTitle, t.privacySectionAdsBody],
              [t.privacySectionBillingTitle, t.privacySectionBillingBody],
            ].map(([heading, body]) => <section key={heading}>
              <h3 className="font-semibold text-slate-900 dark:text-white mb-0.5">{heading}</h3>
              <p>{body}</p>
            </section>)}
            {PRIVACY_POLICY_URL && <button type="button" onClick={() => openWebsite(PRIVACY_POLICY_URL)} className="min-h-11 inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300 font-semibold hover:underline">
              {t.privacyExternalLink}<ExternalLink className="w-3.5 h-3.5" />
            </button>}
            {ACCOUNT_DELETION_URL && <button type="button" onClick={() => openWebsite(ACCOUNT_DELETION_URL)} className="min-h-11 inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300 font-semibold hover:underline">
              {t.privacyAccountDeletion}<ExternalLink className="w-3.5 h-3.5" />
            </button>}
            <button type="button" onClick={onBack} className="w-full h-11 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer">{t.gotIt}</button>
          </article>}

          {page === 'terms' && <article className="select-text space-y-5 pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Last updated: {new Intl.DateTimeFormat(t.localeCode, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${TERMS_UPDATED_AT}T00:00:00Z`))}</p>
            {TERMS_SECTIONS.map(({ title: heading, paragraphs }) => <section key={heading}>
              <h3 className="font-semibold text-slate-900 dark:text-white mb-1">{heading}</h3>
              {paragraphs.map((paragraph) => <p key={paragraph} className="mt-2">{paragraph}</p>)}
            </section>)}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex flex-col items-start gap-2">
              <button type="button" onClick={() => onNavigate('privacy')} className="min-h-11 text-violet-700 dark:text-violet-300 font-semibold underline">{t.privacyPolicy}</button>
              <button type="button" onClick={() => onNavigate('support')} className="min-h-11 text-violet-700 dark:text-violet-300 font-semibold underline">{labels.contact}</button>
              <button type="button" onClick={() => onNavigate('notices')} className="min-h-11 text-violet-700 dark:text-violet-300 font-semibold underline">Third-party legal notices</button>
              <button type="button" onClick={() => openWebsite('https://support.google.com/googleplay/answer/2479637')} className="min-h-11 text-violet-700 dark:text-violet-300 font-semibold underline">Google Play refund information</button>
            </div>
          </article>}
          {page === 'notices' && <ThirdPartyNotices />}
          {notice && <p role="status" className="mt-3 p-3 rounded-xl bg-violet-50 dark:bg-slate-800 text-xs leading-relaxed text-slate-700 dark:text-slate-200 select-text break-words">{notice}</p>}
        </main>
      </div>
    </PhoneShell>
  );
};

const SupportPanel: React.FC<{ diagnostics: SupportDiagnostics; playerId: string | null; openWebsite: (url: string) => void }> = ({ diagnostics, playerId, openWebsite }) => {
  const [category, setCategory] = useState<SupportCategory | ''>('');
  const [message, setMessage] = useState('');
  const [includePlayerId, setIncludePlayerId] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  // Reset consent if a different account becomes active while this screen is open.
  useEffect(() => { setIncludePlayerId(false); }, [playerId]);

  const copy = async (text: string, confirmation: string) => {
    try {
      await copySupportText(text);
      if (mounted.current) setNotice(confirmation);
    } catch {
      if (mounted.current) setNotice('Unable to copy. Long-press the email address or draft below to copy it manually.');
    }
  };
  const draft = () => createSupportDraft({ category: category as SupportCategory, message, diagnostics, playerId, includePlayerId });
  const compose = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice('');
    let email;
    try { email = draft(); } catch (error) { setNotice((error as Error).message); return; }
    setBusy(true);
    try {
      await openSupportEmail(email.subject, email.body);
      if (mounted.current) setNotice('Review and send the draft in your email app. The game has not sent an email. If no email app opens, copy the draft below and email it manually.');
    } catch {
      if (mounted.current) setNotice('An email app could not be opened. Install or configure an email app, or copy the draft below and send it to support@kenoratech.com. The game has not sent an email.');
    } finally { if (mounted.current) setBusy(false); }
  };
  const fieldClassName = 'w-full rounded-xl border border-violet-100 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-violet-500';
  let preview = '';
  if (category && message.trim().length >= 10) {
    try { const email = draft(); preview = `To: ${SUPPORT_EMAIL}\nSubject: ${email.subject}\n\n${email.body}`; } catch { /* Validation is shown on submission. */ }
  }

  return <div className="pt-2 space-y-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
    <section className="p-4 rounded-2xl bg-violet-50/70 dark:bg-slate-900 border border-violet-100 dark:border-slate-800 select-text">
      <p><strong className="text-slate-900 dark:text-white">Developer:</strong> Raj Patel</p>
      <p><strong className="text-slate-900 dark:text-white">Publisher:</strong> KenoraTech</p>
      <p className="mt-2 break-all">{SUPPORT_EMAIL}</p>
      <button type="button" onClick={() => void copy(SUPPORT_EMAIL, 'Support email address copied.')} className="min-h-11 inline-flex items-center gap-1.5 text-violet-700 dark:text-violet-300 font-semibold"><Copy className="w-3.5 h-3.5" />Copy support email</button>
      <button type="button" onClick={() => openWebsite(OFFICIAL_WEBSITE)} className="block min-h-11 text-left text-violet-700 dark:text-violet-300 font-semibold break-all">{OFFICIAL_WEBSITE}</button>
    </section>
    <form onSubmit={(event) => void compose(event)} className="space-y-4">
      <label className="block text-sm font-semibold text-slate-900 dark:text-white">Support category
        <select required value={category} onChange={(event) => setCategory(event.target.value as SupportCategory)} className={`${fieldClassName} mt-1.5`}>
          <option value="" disabled>Select a category</option>
          {SUPPORT_CATEGORIES.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-slate-900 dark:text-white">Your message
        <textarea required minLength={10} maxLength={6000} rows={6} value={message} onChange={(event) => setMessage(event.target.value)} className={`${fieldClassName} mt-1.5 resize-y select-text`} aria-describedby="support-message-help" />
      </label>
      <p id="support-message-help">Describe what happened and how to reproduce it. Do not include passwords, OTPs, authentication tokens or full payment details. {message.length.toLocaleString()}/6,000 characters.</p>
      {playerId && <label className="flex items-start gap-2.5 cursor-pointer">
        <input type="checkbox" checked={includePlayerId} onChange={(event) => setIncludePlayerId(event.target.checked)} className="w-4 h-4 mt-0.5 accent-violet-600 shrink-0" />
        <span>Include my Player ID so support can find my game account. This is optional.</span>
      </label>}
      <details className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 select-text">
        <summary className="min-h-8 cursor-pointer font-semibold text-slate-800 dark:text-slate-100">Review diagnostic details</summary>
        <dl className="mt-2 space-y-1">
          <div><dt className="inline">App version: </dt><dd className="inline">{diagnostics.appVersion}</dd></div>
          {diagnostics.buildNumber && <div><dt className="inline">Build number: </dt><dd className="inline">{diagnostics.buildNumber}</dd></div>}
          {diagnostics.androidVersion && <div><dt className="inline">Android version: </dt><dd className="inline">{diagnostics.androidVersion}</dd></div>}
          {diagnostics.deviceModel && <div><dt className="inline">Device model: </dt><dd className="inline">{diagnostics.deviceModel}</dd></div>}
          {includePlayerId && playerId && <div className="break-all"><dt className="inline">Player ID: </dt><dd className="inline">{playerId}</dd></div>}
        </dl>
      </details>
      <button type="submit" disabled={busy} className="w-full min-h-11 rounded-full bg-violet-600 hover:bg-violet-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"><Mail className="w-4 h-4" />{busy ? 'Opening email…' : 'Open email app'}</button>
      <p>Your email app opens a draft for you to review and send. Nothing is sent automatically.</p>
    </form>
    {preview && <div className="space-y-2">
      <label className="block font-semibold text-slate-900 dark:text-white">Email draft
        <textarea readOnly rows={8} value={preview} className={`${fieldClassName} mt-1.5 select-text`} />
      </label>
      <button type="button" onClick={() => void copy(preview, 'Email draft copied. Paste it into your email app and send it when ready.')} className="min-h-11 inline-flex items-center gap-2 text-violet-700 dark:text-violet-300 font-semibold"><Copy className="w-4 h-4" />Copy email draft</button>
    </div>}
    {notice && <p role="status" className="p-3 rounded-xl bg-violet-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 select-text">{notice}</p>}
  </div>;
};

const ThirdPartyNotices: React.FC = () => {
  const [content, setContent] = useState('');
  const [nativeContent, setNativeContent] = useState('');
  const [error, setError] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const abort = new AbortController();
    void Promise.all([
      fetch('/legal/third-party-notices.txt', { signal: abort.signal }).then((response) => { if (!response.ok) throw new Error('Missing notices'); return response.text(); }),
      fetch('/legal/android-third-party-notices.txt', { signal: abort.signal }).then((response) => { if (!response.ok) throw new Error('Missing Android notices'); return response.text(); }),
    ]).then(([npm, native]) => { if (!abort.signal.aborted) { setContent(npm); setNativeContent(native); } }).catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => { mounted.current = false; abort.abort(); };
  }, []);
  return <article className="pt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300 select-text">
    <p>Third-party rights apply independently of the game Terms & Conditions. The texts below are included with the app and are available offline.</p>
    <a href="/legal/native-purchases-source.tar" download onClick={(event) => {
      if (Capacitor.getPlatform() !== 'android') return;
      event.preventDefault();
      void shareNativeLegalSource().catch(() => { if (mounted.current) setSourceError('Unable to save the archive. Contact support@kenoratech.com for the Native Purchases source.'); });
    }} className="min-h-11 inline-flex items-center text-violet-700 dark:text-violet-300 font-semibold underline">Save or share Native Purchases source (MPL-2.0)</a>
    {sourceError && <p role="status">{sourceError}</p>}
    {error ? <p role="alert">The bundled notices could not be loaded. Reopen this page or contact support@kenoratech.com.</p> : content ? <>
      <pre className="whitespace-pre-wrap break-words font-sans">{content}</pre>
      <pre className="mt-6 whitespace-pre-wrap break-words font-sans">{nativeContent}</pre>
    </> : <p role="status">Loading local notices…</p>}
  </article>;
};
