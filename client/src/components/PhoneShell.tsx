import React, { useEffect, useState } from 'react';
import { admob } from '../game/admob';

interface PhoneShellProps {
  children: React.ReactNode;
  showWaves?: boolean;
}

export const LavenderWaves: React.FC = () => (
  <svg
    viewBox="0 0 1440 260"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="pointer-events-none absolute bottom-0 left-0 w-full h-24 sm:h-28 z-0 select-none"
  >
    <path
      d="M0,125 C280,225 560,35 960,130 C1190,185 1350,100 1440,65 L1440,260 L0,260 Z"
      className="fill-[#EDE9FE] dark:fill-indigo-950/60"
    />
    <path
      d="M0,175 C360,90 760,245 1130,135 C1290,90 1385,120 1440,145 L1440,260 L0,260 Z"
      className="fill-[#DDD6FE]/75 dark:fill-violet-950/55"
    />
  </svg>
);

export const PhoneShell: React.FC<PhoneShellProps> = ({
  children,
  showWaves = true,
}) => {
  const [bannerHeight, setBannerHeight] = useState(0);

  useEffect(() => {
    return admob.onBannerHeightChange(setBannerHeight);
  }, []);

  return (
    <div className="h-dvh w-screen overflow-hidden sm:bg-gradient-to-br sm:from-[#f3efff] sm:via-[#faf8ff] sm:to-[#e9e2ff] dark:sm:from-slate-950 dark:sm:via-slate-900 dark:sm:to-indigo-950/40 flex items-center justify-center sm:p-4" style={{ paddingTop: 'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))', paddingRight: 'var(--safe-area-inset-right, env(safe-area-inset-right, 0px))', paddingBottom: 'var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))', paddingLeft: 'var(--safe-area-inset-left, env(safe-area-inset-left, 0px))' }}>
      <div className="relative w-full h-full sm:w-[400px] sm:h-[820px] sm:max-h-[94dvh] sm:rounded-[38px] sm:border sm:border-violet-200/80 dark:sm:border-slate-800 sm:shadow-[0_28px_80px_rgba(91,33,182,0.16)] dark:sm:shadow-[0_28px_80px_rgba(0,0,0,0.65)] bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden select-none">
        {showWaves && <LavenderWaves />}
        <div
          className="relative z-10 flex-1 flex flex-col min-h-0"
          style={bannerHeight > 0 ? { paddingBottom: bannerHeight } : undefined}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
