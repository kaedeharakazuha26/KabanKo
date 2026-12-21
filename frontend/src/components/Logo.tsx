import { COPY } from '../lib/copy';

interface LogoProps {
  showTagline?: boolean;
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  badge?: 'mint' | 'gold';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 34, wordmark: 'text-lg', tagline: 'text-[10px]' },
  md: { icon: 40, wordmark: 'text-xl', tagline: 'text-[11px]' },
  lg: { icon: 48, wordmark: 'text-2xl', tagline: 'text-xs' },
} as const;

export function Logo({
  showTagline = false,
  inverted = false,
  size = 'md',
  badge = 'mint',
  className = '',
}: LogoProps) {
  const sizing = SIZE_MAP[size];
  const isGold = badge === 'gold';

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={sizing.icon}
        height={sizing.icon}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-xs"
      >
        <defs>
          <linearGradient id={isGold ? 'kbkLogoGold' : 'kbkLogoMint'} x1="0" y1="0" x2="40" y2="40">
            <stop offset="0%" stopColor={isGold ? '#065f46' : '#059669'} />
            <stop offset="65%" stopColor="#0d9488" />
            <stop offset="100%" stopColor={isGold ? '#d97706' : '#064e3b'} />
          </linearGradient>
        </defs>
        <rect
          width="40"
          height="40"
          rx="12"
          fill={`url(#${isGold ? 'kbkLogoGold' : 'kbkLogoMint'})`}
        />
        <rect
          x="6.5"
          y="7.5"
          width="27"
          height="25"
          rx="6"
          stroke={isGold ? '#fde68a' : '#a7f3d0'}
          strokeWidth="1.6"
          strokeOpacity="0.85"
        />
        <path
          d="M15 13.5V26.5M25 13.5L17.5 20L25 26.5"
          stroke="#FFFFFF"
          strokeWidth="2.8"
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
