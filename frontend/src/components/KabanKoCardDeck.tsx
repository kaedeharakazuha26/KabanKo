import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Wifi } from 'lucide-react';
import { SmileySticker, ZineTapeSticker } from './KabanKoStickers';

interface KabanKoCardDeckProps {
  accountNumber: string;
  holderName: string;
  status: 'ACTIVE' | 'DISABLED';
}

type CardSkinId = 'lime' | 'lavender' | 'obsidian';

const CARD_SKINS: {
  id: CardSkinId;
  label: string;
  cardClass: string;
  textClass: string;
  mutedClass: string;
  chipBorder: string;
  badgeBg: string;
  tagLabel: string;
}[] = [
  {
    id: 'lime',
    label: 'Acid Lime',
    cardClass: 'neo-debit-lime',
    textClass: 'text-[#181818]',
    mutedClass: 'text-[#181818]/70',
    chipBorder: 'border-[#181818]/25',
    badgeBg: 'bg-[#181818] text-[#D8FF54]',
    tagLabel: 'KABAN CARD',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    cardClass: 'neo-debit-lavender',
    textClass: 'text-[#181818]',
    mutedClass: 'text-[#181818]/70',
    chipBorder: 'border-[#181818]/25',
    badgeBg: 'bg-[#181818] text-[#C575F8]',
    tagLabel: 'VAULT PASS',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    cardClass: 'neo-debit-obsidian ring-1 ring-white/15',
    textClass: 'text-[#FFFFFF]',
    mutedClass: 'text-[#9E9EA7]',
    chipBorder: 'border-white/25',
    badgeBg: 'bg-[#D8FF54] text-[#181818]',
    tagLabel: 'VIRTUAL',
  },
];

/**
 * Iconic tilted KabanKo Neo-Brutalist Debit Card carousel (100% original KabanKo identity).
 * Default Acid Lime (#D8FF54) with purple zine tape corner sticker, silver EMV chip,
 * PH mobile last-4 digits, and switchable Lavender / Obsidian skins.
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
    <div className="space-y-3 pt-3">
      <div className="group relative mx-auto w-full max-w-[360px] px-1 pt-2 pb-1">
        {/* Playful original KabanKo tape & smiley stickers (clear of card numerals!) */}
        <ZineTapeSticker
          label="YOUR KABAN"
          sublabel="YOUR RULES"
          className="absolute -top-2 -left-1 z-20 transition-transform duration-300 group-hover:-rotate-3"
        />
        <SmileySticker className="absolute -top-3 right-1 z-20 h-9 w-9 transition-transform duration-300 group-hover:rotate-6" />

        {/* Active Tilted Neo-Brutalist Card */}
        <div
          key={skin.id}
          className={`${skin.cardClass} ${skin.textClass} animate-card-swap relative z-10 flex aspect-[1.68/1] -rotate-[2.5deg] flex-col justify-between overflow-hidden rounded-[22px] p-5 shadow-[0_20px_38px_-16px_rgba(24,24,24,0.34)] transition-transform duration-300 group-hover:rotate-0 group-hover:-translate-y-1`}
        >
          {isDisabled ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-1.5 bg-black/65 text-white backdrop-blur-xs">
              <Lock className="h-5 w-5 text-[#D8FF54]" aria-hidden="true" />
              <span className="text-xs font-extrabold tracking-widest uppercase">
                Card Frozen
              </span>
            </div>
          ) : null}

          {/* Top Row: EMV Chip + Bold KABANKO Wordmark + Contactless */}
          <div className="flex items-center justify-between gap-2 pt-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={`acre-emv-chip inline-flex h-7 w-10 items-center justify-center rounded-md border shadow-inner ${skin.chipBorder}`}
              >
                <span className="h-3.5 w-6 rounded-xs border border-[#181818]/25" />
              </span>
              <span className="text-2xl font-black tracking-[-0.04em] uppercase sm:text-[1.7rem]">
                KABAN<span className="font-serif-accent lowercase font-normal text-[1.12em]">ko</span>
              </span>
            </div>
            <Wifi className={`h-4.5 w-4.5 rotate-90 ${skin.mutedClass}`} aria-hidden="true" />
          </div>

          {/* Middle Tagline */}
          <div className="flex items-center justify-between">
            <p className={`text-[9px] leading-tight font-extrabold tracking-[0.14em] uppercase ${skin.mutedClass}`}>
              Your kaban,<br />your rules.
            </p>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-black ${skin.badgeBg}`}>
              ₱
            </span>
          </div>

          {/* Bottom Row: Masked PH Mobile + Holder + Badge */}
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-xs font-extrabold tracking-[0.14em] tabular-nums">
                &bull;&bull;&bull;&bull; &bull;&bull;&bull;&bull; {last4}
              </p>
              <p className={`mt-0.5 truncate text-[10px] font-bold tracking-wider uppercase ${skin.mutedClass}`}>
                {holderName}
              </p>
            </div>
            <span className="text-[11px] font-black tracking-[0.12em] uppercase">
              {skin.tagLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Minimal Skin Switcher */}
      <div className="flex items-center justify-center gap-2 pt-1">
        <button
          type="button"
          data-no-lift
          onClick={() => step(-1)}
          aria-label="Previous card skin"
          className="neo-tile inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Card skin">
          {CARD_SKINS.map((item, idx) => {
            const active = idx === skinIndex;
            const swatch =
              item.id === 'lime'
                ? 'bg-[#D8FF54]'
                : item.id === 'lavender'
                  ? 'bg-[#C575F8]'
                  : 'bg-[#181818] dark:bg-white';
            return (
              <button
                key={item.id}
                type="button"
                data-no-lift
                role="tab"
                aria-selected={active}
                aria-label={`${item.label} card skin`}
                onClick={() => setSkinIndex(idx)}
                className={`h-2.5 rounded-full border border-black/15 transition-all dark:border-white/25 ${swatch} ${
                  active ? 'w-7' : 'w-2.5 opacity-55 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          data-no-lift
          onClick={() => step(1)}
          aria-label="Next card skin"
          className="neo-tile inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
