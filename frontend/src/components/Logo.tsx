import kabankoLogoMark from '../assets/kabanko-logo-mark.png';
import { COPY } from '../lib/copy';

interface LogoProps {
  showTagline?: boolean;
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  badge?: 'mint' | 'gold';
  className?: string;
}

const SIZE_MAP = {
  sm: { img: 'h-9 w-9', wordmark: 'text-lg', tagline: 'text-[10px]' },
  md: { img: 'h-11 w-11', wordmark: 'text-xl', tagline: 'text-[11px]' },
  lg: { img: 'h-13 w-13', wordmark: 'text-2xl', tagline: 'text-xs' },
} as const;

export function Logo({
  showTagline = false,
  inverted = false,
  size = 'md',
  className = '',
}: LogoProps) {
  const sizing = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src={kabankoLogoMark}
        alt="KabanKo logo"
        className={`${sizing.img} shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(6,78,59,0.16)]`}
      />
      <div className="min-w-0">
        <div
          className={`font-black leading-tight tracking-tight ${sizing.wordmark} ${
            inverted ? 'text-white' : 'text-[#181818] dark:text-white'
          }`}
        >
          Kaban<span className={inverted ? 'text-[#D8FF54]' : 'text-[#9333ea] dark:text-[#C575F8]'}>Ko</span>
        </div>
        {showTagline ? (
          <p
            className={`font-semibold tracking-wider uppercase leading-snug ${sizing.tagline} ${
              inverted ? 'text-white/65' : 'text-ink-muted'
            }`}
          >
            {COPY.tagline}
          </p>
        ) : null}
      </div>
    </div>
  );
}
