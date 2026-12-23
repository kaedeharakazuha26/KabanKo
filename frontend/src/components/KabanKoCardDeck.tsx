import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Wifi } from 'lucide-react';
import kabankoLogoMark from '../assets/kabanko-logo-mark.png';

interface KabanKoCardDeckProps {
  accountNumber: string;
  holderName: string;
  status: 'ACTIVE' | 'DISABLED';
}

type CardSkinId = 'graphite' | 'evergreen' | 'pearl';

const CARD_SKINS: {
  id: CardSkinId;
  label: string;
  cardClass: string;
  textClass: string;
  mutedClass: string;
  chipBorder: string;
  tagLabel: string;
}[] = [
  {
    id: 'graphite',
    label: 'Graphite',
    cardClass: 'acre-card-graphite',
    textClass: 'text-white',
    mutedClass: 'text-white/65',
    chipBorder: 'border-amber-200/40',
    tagLabel: 'DEBIT',
  },
  {
    id: 'evergreen',
    label: 'Evergreen',
    cardClass: 'acre-card-evergreen',
    textClass: 'text-white',
    mutedClass: 'text-emerald-100/70',
    chipBorder: 'border-amber-200/40',
    tagLabel: 'VAULT',
  },
  {
    id: 'pearl',
    label: 'Pearl',
    cardClass: 'acre-card-pearl',
    textClass: 'text-[#111916]',
    mutedClass: 'text-[#111916]/60',
    chipBorder: 'border-[#111916]/20',
    tagLabel: 'VIRTUAL',
  },
];

/**
 * Brushed metallic virtual KabanKo debit card carousel inspired by the Acre reference videos.
 * Displays real PH mobile last-4 digits, EMV chip, contactless icon, and frosted overlay if disabled.
 */
export function KabanKoCardDeck({
  accountNumber,
  holderName,
  status,
}: KabanKoCardDeckProps) {
  const [skinIndex, setSkinIndex] = useState(0);
  const skin = CARD_SKINS[skinIndex % CARD_SKINS.length];
  const last4 = accountNumber.slice(-4);
  const isDisabled = status === 'DISABLED';

  const step = (delta: number) => {
    setSkinIndex((prev) => (prev + delta + CARD_SKINS.length) % CARD_SKINS.length);
  };

  return (
    <div className="space-y-2.5">
      <div className="group relative mx-auto w-full max-w-[360px] perspective-[1000px]">
        {/* Subtle stacked card peeking beneath */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 -bottom-2 h-8 rounded-2xl bg-[#0c2e22]/85 shadow-md transition-transform duration-300 group-hover:translate-y-0.5"
        />

        {/* Active Brushed Metallic Card */}
        <div
          key={skin.id}
          className={`${skin.cardClass} ${skin.textClass} animate-card-swap relative z-10 flex aspect-[1.66/1] flex-col justify-between overflow-hidden rounded-2xl p-4 shadow-2xl shadow-black/30 ring-1 ring-white/15 transition-transform duration-300 group-hover:-translate-y-1 sm:p-5`}
        >
          {/* Brushed light sheen */}
          <span
            aria-hidden="true"
            className="acre-card-sheen pointer-events-none absolute inset-0 opacity-60"
          />

          {/* Frosted overlay when account is DISABLED */}
          {isDisabled ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-white/30 text-white backdrop-blur-md">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-[11px] font-bold tracking-wide">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Frozen</span>
              </span>
            </div>
          ) : null}

          {/* Top Row: Brand + Type */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <img
                src={kabankoLogoMark}
                alt=""
                aria-hidden="true"
                className="h-5 w-5 object-contain"
              />
              <span className="text-sm font-black tracking-tight">KabanKo</span>
            </div>
            <span className={`text-[10px] font-extrabold tracking-[0.18em] ${skin.mutedClass}`}>
              {skin.tagLabel}
            </span>
          </div>

          {/* Middle Row: Gold EMV Chip + Contactless + Live Balance */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`acre-emv-chip inline-block h-7 w-9 rounded-md border ${skin.chipBorder} shadow-inner`}
              />
              <Wifi
                className={`h-4 w-4 rotate-90 ${skin.mutedClass}`}
                aria-hidden="true"
              />
            </div>

            <div className="text-right">
              <p className={`text-[9px] font-bold tracking-wider uppercase ${skin.mutedClass}`}>
                {skin.label}
              </p>
              <p className={`text-[10px] font-semibold ${skin.mutedClass}`}>
                PHP Wallet
              </p>
            </div>
          </div>

          {/* Bottom Row: Masked Last 4 + Holder + Overlapping Brand Circles */}
          <div className="relative z-10 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-xs font-bold tracking-[0.14em] tabular-nums">
                •• {last4}
              </p>
              <p className={`mt-0.5 truncate text-[10px] font-semibold uppercase ${skin.mutedClass}`}>
                {holderName}
              </p>
            </div>
            <div className="flex shrink-0 items-center" aria-hidden="true">
              <span className="h-5 w-5 rounded-full bg-[#ef4444]/90" />
              <span className="-ml-2 h-5 w-5 rounded-full bg-[#f59e0b]/90" />
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Card Style Switcher Dots + Arrows */}
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          data-no-lift
          onClick={() => step(-1)}
          aria-label="Previous card style"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-emerald-50 hover:text-ink"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Card styles">
          {CARD_SKINS.map((option, idx) => {
            const active = idx === skinIndex;
            return (
              <button
                key={option.id}
                type="button"
                role="tab"
                data-no-lift
                aria-selected={active}
                aria-label={`${option.label} card style`}
                onClick={() => setSkinIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  active
                    ? 'w-5 bg-[#0c2e22] dark:bg-[#d9f970]'
                    : 'w-1.5 bg-ink-subtle/40 hover:bg-ink-subtle'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          data-no-lift
          onClick={() => step(1)}
          aria-label="Next card style"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-emerald-50 hover:text-ink"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
