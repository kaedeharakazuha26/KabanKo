import { formatPhp } from '../lib/format';

interface SplitPesoAmountProps {
  value: string | number;
  hidden?: boolean;
  className?: string;
  centsClassName?: string;
}

/**
 * Renders a hero PHP balance with bold condensed whole pesos and smaller centavos
 * (inspired by neo-brutalist fintech typography) while providing a single uninterrupted
 * screen-reader string (`₱1,250.00`) so assistive tech announces the currency cleanly.
 */
export function SplitPesoAmount({
  value,
  hidden = false,
  className = '',
  centsClassName = 'text-[0.58em] opacity-75',
}: SplitPesoAmountProps) {
  if (hidden) {
    return (
      <span className={`font-black tracking-tight tabular-nums ${className}`}>
        ₱••••••
      </span>
    );
  }

  const formatted = formatPhp(value);
  const dotIdx = formatted.lastIndexOf('.');
  if (dotIdx === -1) {
    return (
      <span className={`font-black tracking-tight tabular-nums ${className}`}>
        {formatted}
      </span>
    );
  }

  const whole = formatted.slice(0, dotIdx);
  const cents = formatted.slice(dotIdx);

  return (
    <span className={`inline-flex items-baseline font-black tracking-[-0.03em] tabular-nums ${className}`}>
      <span className="sr-only">{formatted}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        <span>{whole}</span>
        <span className={`ml-0.5 font-extrabold ${centsClassName}`}>{cents}</span>
      </span>
    </span>
  );
}
