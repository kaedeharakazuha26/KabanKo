import { useEffect, useState } from 'react';
import kabankoLogoMark from '../assets/kabanko-logo-mark.png';
import { COPY } from '../lib/copy';
import { APP_VERSION_LABEL } from '../lib/version';

/**
 * Glossy opening reveal shown once per fresh page load.
 * Automatically skipped in Vitest test mode and respects prefers-reduced-motion.
 */
export function SiteOpenIntro() {
  const isTestMode = import.meta.env.MODE === 'test';
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [phase, setPhase] = useState<'visible' | 'exiting' | 'done'>(() =>
    isTestMode || prefersReduced ? 'done' : 'visible',
  );

  useEffect(() => {
    if (phase === 'done') return;

    const exitTimer = window.setTimeout(() => {
      setPhase('exiting');
    }, 680);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 1080);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === 'done') {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#181818] ${
        phase === 'exiting' ? 'animate-splash-exit pointer-events-none' : ''
      }`}
    >
      <div className="animate-splash-logo flex flex-col items-center gap-3 text-center">
        <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-white/15 bg-[#232323] shadow-2xl">
          <img src={kabankoLogoMark} alt="" className="relative z-10 h-12 w-12 object-contain" />
        </div>

        <div>
          <p className="text-2xl font-black tracking-tight text-white">
            Kaban<span className="font-serif-accent text-[#D8FF54]">Ko</span>
          </p>
          <p className="mt-0.5 text-xs font-semibold tracking-wider text-white/60 uppercase">
            {COPY.tagline} &middot; {APP_VERSION_LABEL}
          </p>
        </div>

        <div className="mt-2 h-1.5 w-36 overflow-hidden rounded-full bg-white/12">
          <div className="animate-splash-bar h-full w-full rounded-full bg-gradient-to-r from-[#C575F8] to-[#D8FF54]" />
        </div>
      </div>
    </div>
  );
}
