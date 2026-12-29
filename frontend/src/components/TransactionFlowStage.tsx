import { Check, ShieldCheck, Wallet } from 'lucide-react';
import kabankoLogoMark from '../assets/kabanko-logo-mark.png';
import { formatPhp } from '../lib/format';

interface TransactionFlowStageProps {
  mode: 'cashin' | 'transfer';
  phase: 'processing' | 'success';
  amount: string | number;
  accountLast4?: string;
  recipientName?: string;
}

const COIN_BURST = [
  { left: '12%', top: '18%', delay: '0ms', size: 'h-6 w-6 text-[10px]' },
  { left: '84%', top: '16%', delay: '140ms', size: 'h-5 w-5 text-[9px]' },
  { left: '18%', top: '76%', delay: '260ms', size: 'h-5 w-5 text-[9px]' },
  { left: '82%', top: '72%', delay: '90ms', size: 'h-6 w-6 text-[10px]' },
  { left: '48%', top: '6%', delay: '200ms', size: 'h-4 w-4 text-[8px]' },
] as const;

/**
 * Combined money-flow animation stage inspired by the user's Acre & Glassy Checkout V2 videos:
 * - Processing: glowing warm card + sweeping security shimmer + pulsing shield check + flying coins.
 * - Success: card morphs smoothly to evergreen vault green with animated SVG checkmark stroke draw.
 */
export function TransactionFlowStage({
  mode,
  phase,
  amount,
  accountLast4 = '0000',
  recipientName,
}: TransactionFlowStageProps) {
  const isSuccess = phase === 'success';
  const isTransfer = mode === 'transfer';

  const heading = isSuccess
    ? isTransfer
      ? recipientName
        ? `Sent to ${recipientName}!`
        : 'Transfer Complete!'
      : 'You’re all set!'
    : isTransfer
      ? 'On its way...'
      : 'Securing your top-up...';

  const subtext = isSuccess
    ? isTransfer
      ? 'Ledger verified and settled instantly.'
      : 'Fresh mock pesos landed in your kaban.'
    : isTransfer
      ? 'Running security checks & updating the ledger'
      : 'Encrypting deposit details & crediting your vault';

  const steps = isTransfer
    ? ['Sent', 'Verified', 'Delivered']
    : ['Initiated', 'Secured', 'Credited'];

  return (
    <div
      aria-live="polite"
      className="relative overflow-hidden rounded-[2rem] border border-border bg-surface px-4 py-7 text-center sm:px-6"
    >
      {/* Soft radial glow morphing from lavender (processing) to acid lime (success) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 h-52 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-all duration-700 ${
          isSuccess ? 'bg-[#D8FF54]/45 dark:bg-[#D8FF54]/22' : 'bg-[#C575F8]/35 dark:bg-[#C575F8]/22'
        }`}
      />

      {/* Flying Lime Peso Coins */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {COIN_BURST.map((coin, idx) => (
          <span
            key={idx}
            style={{
              left: coin.left,
              top: coin.top,
              animationDelay: coin.delay,
            }}
            className={`${coin.size} ${
              isSuccess ? 'animate-coin-settle' : 'animate-coin-orbit'
            } absolute inline-flex items-center justify-center rounded-full border border-[#181818]/20 bg-[#D8FF54] font-black text-[#181818] shadow-md`}
          >
            ₱
          </span>
        ))}
      </div>

      {/* Central Morphing Card */}
      <div className="relative z-10 mx-auto w-full max-w-[248px]">
        <div
          className={`relative overflow-hidden rounded-2xl p-4 text-left shadow-2xl transition-all duration-700 ${
            isSuccess
              ? 'animate-card-settle bg-[#D8FF54] text-[#181818] ring-2 ring-[#181818]/15'
              : 'animate-card-float bg-[#181818] text-white ring-1 ring-white/15'
          }`}
        >
          {/* Animated Glass Shimmer Sweep */}
          <span
            aria-hidden="true"
            className="animate-card-shimmer pointer-events-none absolute inset-0"
          />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <img
                src={kabankoLogoMark}
                alt=""
                aria-hidden="true"
                className="h-4.5 w-4.5 object-contain"
              />
              <span className="text-xs font-black tracking-tight">KabanKo</span>
            </div>
            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${isSuccess ? 'bg-[#181818]' : 'bg-[#C575F8]/25'}`}>
              {isSuccess ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#D8FF54]"
                >
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-check-draw"
                  />
                </svg>
              ) : isTransfer ? (
                <ShieldCheck className="h-3.5 w-3.5 animate-pulse text-[#C575F8]" aria-hidden="true" />
              ) : (
                <Wallet className="h-3.5 w-3.5 animate-pulse text-[#D8FF54]" aria-hidden="true" />
              )}
            </span>
          </div>

          <div className="relative z-10 mt-5 flex items-end justify-between gap-2">
            <div>
              <p className={`text-[9px] font-bold tracking-widest uppercase ${isSuccess ? 'text-[#181818]/65' : 'text-white/65'}`}>
                {isTransfer ? 'Transfer Amount' : 'Deposit Amount'}
              </p>
              <p className="mt-0.5 text-lg font-black tracking-tight tabular-nums">
                {formatPhp(amount)}
              </p>
            </div>
            <span className={`font-mono text-[11px] font-bold tabular-nums ${isSuccess ? 'text-[#181818]/75' : 'text-white/75'}`}>
              •• {accountLast4}
            </span>
          </div>
        </div>
      </div>

      {/* Status Copy */}
      <div className="relative z-10 mt-5 space-y-1">
        <p className="text-base font-black tracking-tight text-ink">{heading}</p>
        <p className="text-xs text-ink-muted">{subtext}</p>
      </div>

      {/* 3-Step Animated Progress Track */}
      <div className="relative z-10 mx-auto mt-5 max-w-xs">
        <div className="h-1.5 overflow-hidden rounded-full bg-border">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              isSuccess ? 'w-full bg-[#181818] dark:bg-[#D8FF54]' : 'animate-progress-indeterminate w-2/3 bg-[#C575F8]'
            }`}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] font-bold">
          {steps.map((label, idx) => {
            const done = isSuccess || idx === 0;
            return (
              <span
                key={label}
                className={`inline-flex items-center gap-1 transition-colors ${
                  done ? 'text-brand' : 'text-ink-subtle'
                }`}
              >
                {done ? <Check className="h-2.5 w-2.5" aria-hidden="true" /> : null}
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
