import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { getTranslations } from '../game/i18n';
import { AppLanguage, TutorialStep } from '../game/types';

interface TutorialCoachProps {
  step: TutorialStep;
  language: AppLanguage;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

export const TutorialCoach: React.FC<TutorialCoachProps> = ({
  step,
  language,
  onNext,
  onBack,
  onSkip,
  onFinish,
}) => {
  if (step === 'NONE') return null;

  const t = getTranslations(language);
  const isClearStep = step === 'STEP_CLEAR';

  return (
    <div
      className="pointer-events-none absolute inset-x-3 bottom-16 z-30 flex justify-center"
      role="region"
      aria-label="Level 1 tutorial coach"
    >
      <div className="pointer-events-auto w-full max-w-[368px] rounded-2xl bg-white/98 border border-slate-200 shadow-[0_14px_34px_rgba(15,23,42,0.14)] px-4 py-3 text-left transition-all duration-200">
        {/* Top Metadata + Skip Row */}
        <div className="flex items-center justify-between gap-3">
          <span
            className={`text-xs font-semibold tabular-nums ${
              isClearStep ? 'text-indigo-600' : 'text-rose-600'
            }`}
          >
            {t.tutStep(isClearStep ? 1 : 2, 2)}
          </span>

          <button
            type="button"
            onClick={onSkip}
            aria-label={t.skip}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>{t.skip}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {isClearStep ? (
          <div className="mt-1.5 flex flex-col gap-2">
            <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
              {t.tutClearTitle}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t.tutClearBody}
            </p>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-indigo-600">
                {t.tutClearPrompt}
              </span>
              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t.next}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-1.5 flex flex-col gap-2.5">
            <h3 className="font-display text-sm font-bold text-slate-950 leading-snug">
              {t.tutStuckTitle}
            </h3>

            {/* Mini Visual Demo: Stuck Red Arrow vs Unblocked */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center gap-3">
              <svg
                viewBox="0 0 112 52"
                aria-hidden="true"
                className="w-24 h-11 shrink-0"
              >
                {/* Background subtle dots */}
                <circle cx="16" cy="14" r="2.2" fill="rgba(15,23,42,0.16)" />
                <circle cx="16" cy="38" r="2.2" fill="rgba(15,23,42,0.16)" />

                {/* Stuck Red Arrow hitting horizontal black blocker */}
                <path
                  d="M 18 26 L 62 26"
                  fill="none"
                  stroke="#E11D48"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 70 26 L 56 18.5 L 56 33.5 Z"
                  fill="#E11D48"
                  stroke="#E11D48"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />

                {/* Impact ring at collision */}
                <circle
                  cx="82"
                  cy="26"
                  r="8"
                  fill="rgba(225,29,72,0.15)"
                  stroke="#E11D48"
                  strokeWidth="1.8"
                  strokeDasharray="3 2"
                />

                {/* Blocking ink-black arrow */}
                <path
                  d="M 86 44 L 86 14"
                  fill="none"
                  stroke="#0B101E"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <path
                  d="M 86 6 L 78.5 19 L 93.5 19 Z"
                  fill="#0B101E"
                  stroke="#0B101E"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
              </svg>

              <p className="text-[11px] text-slate-600 leading-snug">
                {t.tutStuckBodyBefore}
                <strong className="text-rose-600 font-semibold">
                  {t.tutStuckBodyHighlight}
                </strong>
                {t.tutStuckBodyAfter}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.back}
              </button>
              <button
                type="button"
                onClick={onFinish}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.gotIt}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

