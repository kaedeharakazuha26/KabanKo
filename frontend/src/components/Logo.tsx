import { BaryaAvatar } from './BaryaMascot';
import { COPY } from '../lib/copy';

interface LogoProps {
  showTagline?: boolean;
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  badge?: 'mint' | 'gold';
  className?: string;
}

const SIZE_MAP = {
  sm: { avatar: 'sm' as const, wordmark: 'text-lg', tagline: 'text-[10px]' },
  md: { avatar: 'md' as const, wordmark: 'text-xl', tagline: 'text-[11px]' },
  lg: { avatar: 'lg' as const, wordmark: 'text-2xl', tagline: 'text-xs' },
} as const;

export function Logo({
  showTagline = false,
  inverted = false,
  size = 'md',
  badge = 'mint',
  className = '',
}: LogoProps) {
  const sizing = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <BaryaAvatar
        size={sizing.avatar}
        ring={inverted ? 'glass' : badge}
        alt="KabanKo mascot emblem"
      />
      <div className="min-w-0">
        <div
          className={`font-extrabold leading-tight tracking-tight ${sizing.wordmark} ${
            inverted ? 'text-white' : 'text-ink'
          }`}
        >
          Kaban<span className={inverted ? 'text-accent-bright' : 'text-teal'}>Ko</span>
        </div>
        {showTagline ? (
          <p
            className={`font-semibold tracking-wider uppercase leading-snug ${sizing.tagline} ${
              inverted ? 'text-emerald-100' : 'text-ink-muted'
            }`}
          >
            {COPY.tagline}
          </p>
        ) : null}
      </div>
    </div>
  );
}
