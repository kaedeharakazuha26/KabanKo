import { useState } from 'react';
import { Footprints, Hand, Sparkles } from 'lucide-react';
import baryaWave from '../assets/barya-wave.jpg';
import baryaTilt from '../assets/barya-tilt.jpg';
import baryaRunA from '../assets/barya-run-a.jpg';
import baryaRunB from '../assets/barya-run-b.jpg';
import baryaAvatar from '../assets/barya-avatar.jpg';
import baryaAvatarWink from '../assets/barya-avatar-wink.jpg';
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
  mint: 'ring-2 ring-emerald-200 bg-white',
  gold: 'ring-2 ring-amber-300 bg-white',
  glass: 'ring-4 ring-white/30 bg-white/95 shadow-lg',
} as const;

/**
 * Circular mascot emblem with real 2-frame head-tilt + wink animation inside the app.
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

interface BaryaRunnerProps {
  size?: 'xs' | 'sm' | 'md';
  label?: string;
  className?: string;
}

const RUNNER_SIZE_CLASS = {
  xs: 'h-10 w-10',
  sm: 'h-14 w-14',
  md: 'h-20 w-20',
} as const;

/**
 * Compact 2-frame running Barya sprite that patrols smoothly left-to-right and flips back.
 */
export function BaryaRunner({
  size = 'sm',
  label,
  className = '',
}: BaryaRunnerProps) {
  const spriteClass = RUNNER_SIZE_CLASS[size];

  return (
    <div className={`relative w-full overflow-hidden ${className}`}>
      {label ? (
        <p className="mb-1 text-[10px] font-extrabold tracking-widest text-brand/80 uppercase">
          {label}
        </p>
      ) : null}
      <div
        className={`relative w-full ${
          size === 'xs' ? 'h-11' : size === 'sm' ? 'h-15' : 'h-22'
        }`}
      >
        {/* Soft dashed ground rail */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-1 border-b border-dashed border-emerald-300/80"
        />
        {/* Patrol carriage moves left-to-right then flips horizontally for return lap */}
        <div className="animate-barya-patrol absolute bottom-0 left-0">
          <div className="animate-barya-patrol-flip">
            <div className={`animate-barya-stride-bounce relative ${spriteClass}`}>
              <img
                src={baryaRunA}
                alt="Barya running to guard your kaban"
                className="animate-barya-run-a h-full w-full object-contain mix-blend-multiply"
              />
              <img
                src={baryaRunB}
                alt=""
                aria-hidden="true"
                className="animate-barya-run-b pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-multiply"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface BaryaHeroProps {
  initialQuip?: string;
  quips?: readonly string[];
  badge?: string;
}

/**
 * Auth/hero Barya mascot featuring true head-tilt + wink frame animation and an optional Run mode.
 */
export function BaryaHero({
  initialQuip,
  quips = COPY.baryaBoopQuips,
  badge,
}: BaryaHeroProps) {
  const [quipIndex, setQuipIndex] = useState(0);
  const [booped, setBooped] = useState(false);
  const [mode, setMode] = useState<'wave' | 'run'>('wave');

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
      <div className="animate-barya-bubble relative z-10 -mb-2 max-w-[225px] self-start rounded-2xl rounded-bl-sm border border-emerald-200/80 bg-white/95 px-3.5 py-2 text-xs font-semibold leading-snug text-ink shadow-md shadow-emerald-900/10 sm:-ml-4">
        <p>{mode === 'run' ? 'Zooming to guard every peso!' : activeQuip}</p>
        {badge ? (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase">
            <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
            {badge}
          </span>
        ) : null}
      </div>

      {/* Interactive Stage */}
      <button
        type="button"
        data-no-lift
        onClick={handleBoop}
        onAnimationEnd={() => setBooped(false)}
        aria-label="Boop Barya for a new tip"
        title="Boop Barya!"
        className="group relative flex h-44 w-56 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand sm:h-46 sm:w-64"
      >
        {/* Animated dashed orbit ring */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-6 inset-y-2 rounded-full border border-dashed border-emerald-300/85 ${
            mode === 'run' ? 'animate-barya-orbit-fast' : 'animate-barya-orbit'
          }`}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 inset-y-6 rounded-full bg-gradient-to-br from-emerald-100/70 via-white/40 to-amber-100/70 blur-md"
        />

        {/* Twinkling ambient sparkles */}
        <span
          aria-hidden="true"
          className="animate-barya-sparkle pointer-events-none absolute top-5 right-8 h-2.5 w-2.5 rounded-full bg-amber-300/90 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="animate-barya-sparkle-delayed pointer-events-none absolute bottom-10 left-8 h-2 w-2 rounded-full bg-emerald-400/90 shadow-xs"
        />
        <span
          aria-hidden="true"
          className="animate-barya-sparkle pointer-events-none absolute top-14 left-6 h-1.5 w-1.5 rounded-full bg-teal-400/90"
        />

        {mode === 'run' ? (
          <div className="relative z-10 w-full px-2">
            <div className="animate-barya-patrol-hero relative h-36 w-full">
              <div className="animate-barya-patrol-flip-hero absolute bottom-0 left-0">
                <div
                  className={`animate-barya-stride-bounce relative h-32 w-32 sm:h-36 sm:w-36 ${
                    booped ? 'animate-barya-boop' : ''
                  }`}
                >
                  <img
                    src={baryaRunA}
                    alt="Barya running cheerfully"
                    className="animate-barya-run-a h-full w-full object-contain mix-blend-multiply"
                  />
                  <img
                    src={baryaRunB}
                    alt=""
                    aria-hidden="true"
                    className="animate-barya-run-b pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-multiply"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`relative z-10 h-40 w-40 transition-transform duration-300 group-hover:scale-110 sm:h-44 sm:w-44 ${
              booped ? 'animate-barya-boop' : 'animate-barya-wave'
            }`}
          >
            <img
              src={baryaWave}
              alt="Barya waving happily and tilting its head with a golden coin charm"
              className="animate-barya-frame-a h-full w-full object-contain mix-blend-multiply"
            />
            <img
              src={baryaTilt}
              alt=""
              aria-hidden="true"
              className="animate-barya-frame-b pointer-events-none absolute inset-0 h-full w-full object-contain mix-blend-multiply"
            />
          </div>
        )}
      </button>

      {/* Tiny Pose Mode Toggle */}
      <div
        role="group"
        aria-label="Barya animation mode"
        className="mt-0.5 inline-flex rounded-full border border-emerald-200/80 bg-white/85 p-0.5 shadow-xs"
      >
        <button
          type="button"
          onClick={() => setMode('wave')}
          aria-pressed={mode === 'wave'}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
            mode === 'wave' ? 'bg-brand text-white' : 'text-ink-muted hover:text-brand'
          }`}
        >
          <Hand className="h-3 w-3" aria-hidden="true" />
          <span>Wave</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('run')}
          aria-pressed={mode === 'run'}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
            mode === 'run' ? 'bg-brand text-white' : 'text-ink-muted hover:text-brand'
          }`}
        >
          <Footprints className="h-3 w-3" aria-hidden="true" />
          <span>Run</span>
        </button>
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
