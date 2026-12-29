interface StickerProps {
  className?: string;
}

/**
 * Original KabanKo zine/collage stickers inspired by neo-brutalist fintech art.
 * Strictly zero external/copyrighted photos — pure CSS & inline SVG typography.
 */
export function ZineTapeSticker({
  label = 'YOUR KABAN',
  sublabel = 'YOUR RULES',
  className = '',
}: StickerProps & { label?: string; sublabel?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`neo-sticker-tape pointer-events-none inline-flex -rotate-6 flex-col items-start rounded-sm bg-[#C575F8] px-2.5 py-1.5 text-[#181818] shadow-md select-none ${className}`}
    >
      <span className="text-[9px] leading-[1.05] font-black tracking-tight uppercase">
        {label}
      </span>
      <span className="text-[9px] leading-[1.05] font-black tracking-tight uppercase">
        {sublabel}
      </span>
    </div>
  );
}

export function TornBadgeSticker({
  lines = ['SMALL BARYA', 'BIG', 'FREEDOM'],
  className = '',
}: StickerProps & { lines?: string[] }) {
  return (
    <div
      aria-hidden="true"
      className={`neo-sticker-torn pointer-events-none inline-flex rotate-6 flex-col items-center justify-center bg-[#181818] px-3 py-2 text-center text-[#FFFFFF] shadow-lg select-none dark:bg-[#D8FF54] dark:text-[#181818] ${className}`}
    >
      {lines.map((line, i) => (
        <span
          key={i}
          className={`leading-[1.08] font-black tracking-wide uppercase ${
            i === 0 ? 'text-[8px] text-[#D8FF54] dark:text-[#181818]' : 'text-[9.5px]'
          }`}
        >
          {line}
        </span>
      ))}
    </div>
  );
}

export function StampSticker({
  lines = ['PESO', 'MEETS', 'PEOPLE'],
  className = '',
}: StickerProps & { lines?: string[] }) {
  return (
    <div
      aria-hidden="true"
      className={`neo-sticker-stamp pointer-events-none inline-flex rotate-6 flex-col items-center justify-center rounded-md border-2 border-dashed border-[#181818]/40 bg-[#C575F8] px-2.5 py-1.5 text-center text-[#181818] shadow-md select-none ${className}`}
    >
      {lines.map((line, i) => (
        <span key={i} className="text-[8.5px] leading-[1.05] font-black tracking-wider uppercase">
          {line}
        </span>
      ))}
    </div>
  );
}

export function LimeDoodlePill({
  label = 'TOP UP',
  className = '',
}: StickerProps & { label?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-flex -rotate-3 items-center rounded-full border-2 border-[#181818] bg-[#D8FF54] px-2.5 py-0.5 text-[9.5px] font-black tracking-wider text-[#181818] uppercase shadow-xs select-none ${className}`}
    >
      {label}
    </span>
  );
}

export function SmileySticker({ className = '' }: StickerProps) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none inline-flex h-10 w-10 rotate-12 items-center justify-center rounded-full border-2 border-[#181818] bg-[#FFFFFF] text-[#181818] shadow-md select-none ${className}`}
    >
      <svg viewBox="0 0 28 28" className="h-6 w-6" fill="none">
        <circle cx="10" cy="11" r="1.8" fill="#181818" />
        <circle cx="18" cy="11" r="1.8" fill="#181818" />
        <path
          d="M8.5 16.5C10.2 19.8 17.8 19.8 19.5 16.5"
          stroke="#181818"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
