import { COPY } from '../lib/copy';

interface LogoProps {
  showTagline?: boolean;
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 28, wordmark: 'text-lg', tagline: 'text-xs' },
  md: { icon: 36, wordmark: 'text-xl', tagline: 'text-xs' },
  lg: { icon: 44, wordmark: 'text-2xl', tagline: 'text-sm' },
} as const;

export function Logo({
  showTagline = false,
  inverted = false,
  size = 'md',
  className = '',
}: LogoProps) {
  const sizing = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <svg
        width={sizing.icon}
        height={sizing.icon}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          fill={inverted ? '#064E3B' : '#065F46'}
          stroke={inverted ? '#10B981' : 'none'}
          strokeWidth={inverted ? '1.5' : '0'}
        />
        <rect
          x="6.5"
          y="7.5"
          width="23"
          height="21"
          rx="3.5"
          stroke={inverted ? '#34D399' : '#10B981'}
          strokeWidth="1.75"
        />
        <path
          d="M13.5 12.5V23.5M21.5 12.5L15.75 18L21.5 23.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="min-w-0">
        <div
          className={`font-extrabold leading-tight tracking-tight ${sizing.wordmark} ${
            inverted ? 'text-white' : 'text-ink'
          }`}
        >
          Kaban<span className={inverted ? 'text-accent-bright' : 'text-brand'}>Ko</span>
        </div>
        {showTagline ? (
          <p
            className={`leading-snug ${sizing.tagline} ${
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
