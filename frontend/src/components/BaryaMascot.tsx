import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import baryaWaveWinkAnim from '../assets/barya-wave-wink.webp';
import baryaRunAnim from '../assets/barya-run.webp';
import baryaAvatar from '../assets/barya-avatar.png';
import baryaAvatarWink from '../assets/barya-avatar-wink.png';
import { COPY } from '../lib/copy';

interface BaryaAvatarProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: 'mint' | 'gold' | 'glass';
  className?: string;
  alt?: string;
  animated?: boolean;
}

const AVATAR_SIZE_CLASS = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
} as const;

const AVATAR_RING_CLASS = {
  mint: 'ring-2 ring-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50',
  gold: 'ring-2 ring-amber-300 bg-gradient-to-br from-amber-50 via-white to-emerald-50',
  glass: 'ring-4 ring-white/35 bg-gradient-to-br from-emerald-50 via-white to-amber-50 shadow-lg',
} as const;

/**
 * Circular mascot emblem with true transparent PNG 2-frame head-tilt + wink animation.
 */
export function BaryaAvatar({
  size = 'sm',
  ring = 'mint',
  className = '',
  alt = 'Barya the KabanKo mascot',
  animated = true,
}: BaryaAvatarProps) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full transition-transform duration-300 hover:scale-110 hover:rotate-3 ${AVATAR_SIZE_CLASS[size]} ${AVATAR_RING_CLASS[ring]} ${
        animated ? 'animate-barya-bob' : ''
      } ${className}`}
    >
      <img
        src={baryaAvatar}
        alt={alt}
        className={`h-full w-full object-cover object-top ${
          animated ? 'animate-barya-frame-a' : ''
        }`}
      />
      {animated ? (
        <img
          src={baryaAvatarWink}
          alt=""
          aria-hidden="true"
          className="animate-barya-frame-b pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
        />
      ) : null}
    </span>
  );
}

interface BaryaHeroProps {
  initialQuip?: string;
  quips?: readonly string[];
  badge?: string;
}

/**
 * Interactive waving & winking Barya mascot rendered from transparent animated WebP (no background).
 */
export function BaryaHero({
  initialQuip,
  quips = COPY.baryaBoopQuips,
  badge,
}: BaryaHeroProps) {
  const [quipIndex, setQuipIndex] = useState(0);
  const [booped, setBooped] = useState(false);

  const activeQuip =
    quipIndex === 0 && initialQuip ? initialQuip : quips[quipIndex % quips.length];

  const handleBoop = () => {
    setQuipIndex((prev) => (prev + 1) % quips.length);
    setBooped(false);
    window.requestAnimationFrame(() => setBooped(true));
  };

  return (
    <div className="relative mx-auto flex w-full max-w-xs flex-col items-center">
      {/* Speech Bubble */}
      <div className="animate-barya-bubble relative z-10 -mb-2 max-w-[220px] self-start rounded-2xl rounded-bl-sm border border-emerald-200/80 bg-white/95 px-3 py-1.5 text-xs font-semibold leading-snug text-ink shadow-md shadow-emerald-900/10 sm:-ml-2">
        <p>{activeQuip}</p>
        {badge ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase">
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            {badge}
          </span>
        ) : null}
      </div>

      {/* Interactive Transparent Animated WebP Waving & Winking Barya */}
      <button
        type="button"
        data-no-lift
        onClick={handleBoop}
        onAnimationEnd={() => setBooped(false)}
        aria-label="Boop Barya for a new tip"
        title="Boop Barya!"
        className="group relative flex h-44 w-44 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:h-48 sm:w-48"
      >
        <span
          aria-hidden="true"
          className="animate-barya-orbit pointer-events-none absolute inset-2 rounded-full border border-dashed border-emerald-300/80"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-br from-emerald-100/65 via-white/25 to-amber-100/65 blur-md"
        />

        <span
          aria-hidden="true"
          className="animate-barya-sparkle pointer-events-none absolute top-4 right-5 h-2 w-2 rounded-full bg-amber-300/90 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="animate-barya-sparkle-delayed pointer-events-none absolute bottom-9 left-5 h-1.5 w-1.5 rounded-full bg-emerald-400/90 shadow-xs"
        />

        <div
          className={`relative z-10 flex h-40 w-40 items-center justify-center transition-transform duration-300 group-hover:scale-105 sm:h-44 sm:w-44 ${
            booped ? 'animate-barya-boop' : ''
          }`}
        >
          <img
            src={baryaWaveWinkAnim}
            alt="Barya waving happily and winking with a golden heart charm"
            className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(6,78,59,0.14)]"
          />
        </div>
      </button>
    </div>
  );
}

/**
 * Transparent animated Barya running back and forth right above the Balance card.
 */
export function BaryaBalanceRunner() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative -mb-2.5 h-14 w-full overflow-hidden select-none sm:h-16"
    >
      <div className="animate-barya-patrol-pos absolute bottom-0 left-[1%] flex h-14 w-14 items-end justify-center sm:h-16 sm:w-16">
        <img
          src={baryaRunAnim}
          alt=""
          className="animate-barya-patrol-flip h-full w-full object-contain object-bottom drop-shadow-[0_4px_8px_rgba(6,78,59,0.18)]"
        />
      </div>
    </div>
  );
}

interface BaryaSaysCardProps {
  message: string;
  variant?: 'customer' | 'admin';
}

export function BaryaSaysCard({ message, variant = 'customer' }: BaryaSaysCardProps) {
  return (
    <div
      className={`group rounded-2xl border p-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md ${
        variant === 'admin'
          ? 'border-amber-200/80 bg-gradient-to-br from-amber-50/90 via-white to-emerald-50/70'
          : 'border-emerald-200/75 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/60'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <BaryaAvatar size="sm" ring={variant === 'admin' ? 'gold' : 'mint'} />
        <div className="min-w-0">
          <p
            className={`text-[10px] font-extrabold tracking-wider uppercase ${
              variant === 'admin' ? 'text-amber-800' : 'text-brand'
            }`}
          >
            {COPY.mascotName} says
          </p>
          <p className="mt-0.5 text-xs leading-snug font-medium text-ink-secondary">{message}</p>
        </div>
      </div>
    </div>
  );
}
