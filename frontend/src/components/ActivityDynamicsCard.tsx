import { useMemo, useState } from 'react';
import { TrendingUp, Sparkles } from 'lucide-react';
import { formatPhp } from '../lib/format';
import type { TransactionHistoryItemDto } from '../types/api';

interface ActivityDynamicsCardProps {
  transactions: TransactionHistoryItemDto[];
  totalCashIn: string | number;
  totalReceivedIn: string | number;
  totalTransferredOut: string | number;
}

interface ChartPoint {
  key: string;
  label: string;
  amount: number;
  amountText: string;
  kind: 'in' | 'out';
  ref: string;
}

function formatCompactPeso(value: number): string {
  const hasCents = Math.abs(value - Math.round(value)) > 0.004;
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(value);
}

/**
 * Signature bright-mint striped card inspired by the fintech reference reel:
 * interactive animated bar tracker with diagonal hatch bars, active dark pill bar,
 * floating dark tooltip badge, and smooth spring entrance animation.
 */
export function ActivityDynamicsCard({
  transactions,
  totalCashIn,
  totalReceivedIn,
  totalTransferredOut,
}: ActivityDynamicsCardProps) {
  const [mode, setMode] = useState<'bars' | 'summary'>('bars');

  const points = useMemo<ChartPoint[]>(() => {
    if (transactions.length === 0) {
      const cashInVal = Number(totalCashIn) || 0;
      const recvVal = Number(totalReceivedIn) || 0;
      const outVal = Number(totalTransferredOut) || 0;
      return [
        {
          key: 'dep',
          label: 'Deposits',
          amount: cashInVal,
          amountText: formatPhp(totalCashIn),
          kind: 'in',
          ref: 'Lifetime',
        },
        {
          key: 'recv',
          label: 'Received',
          amount: recvVal,
          amountText: formatPhp(totalReceivedIn),
          kind: 'in',
          ref: 'Lifetime',
        },
        {
          key: 'out',
          label: 'Sent',
          amount: outVal,
          amountText: formatPhp(totalTransferredOut),
          kind: 'out',
          ref: 'Lifetime',
        },
      ];
    }

    return [...transactions]
      .slice(0, 5)
      .reverse()
      .map((tx, idx) => {
        const isIn = tx.direction === 'CASH_IN' || tx.direction === 'INCOMING';
        const shortName =
          tx.direction === 'CASH_IN'
            ? 'Top up'
            : tx.counterpartyName.split(' ')[0] || `Tx ${idx + 1}`;
        return {
          key: tx.referenceNumber,
          label: shortName.slice(0, 8),
          amount: Number(tx.amount) || 0,
          amountText: formatCompactPeso(Number(tx.amount) || 0),
          kind: isIn ? 'in' : 'out',
          ref: tx.referenceNumber.slice(-6),
        };
      });
  }, [transactions, totalCashIn, totalReceivedIn, totalTransferredOut]);

  const maxAmount = Math.max(1, ...points.map((p) => p.amount));
  const defaultActiveIndex = Math.max(
    0,
    points.reduce(
      (bestIdx, item, idx, arr) => (item.amount > arr[bestIdx].amount ? idx : bestIdx),
      0,
    ),
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(defaultActiveIndex);
  const activeIdx = selectedIndex < points.length ? selectedIndex : defaultActiveIndex;
  const activePoint = points[activeIdx];

  const netCashIn = (Number(totalCashIn) || 0) + (Number(totalReceivedIn) || 0);
  const netOut = Number(totalTransferredOut) || 0;
  const inShare = netCashIn + netOut > 0 ? Math.round((netCashIn / (netCashIn + netOut)) * 100) : 100;

  return (
    <section
      aria-label="Activity dynamics"
      className="mint-dynamics-card relative overflow-hidden rounded-3xl p-4 text-[#0b2319] shadow-md shadow-emerald-900/10 sm:p-5"
    >
      {/* Subtle diagonal hatch lines background pattern */}
      <span
        aria-hidden="true"
        className="mint-hatch-overlay pointer-events-none absolute inset-0 opacity-30"
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d1412] text-[#7bf0a4]">
              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-black tracking-tight text-[#0b2319]">Activity Dynamics</h2>
          </div>
          <p className="mt-1 text-[11px] font-semibold text-[#11422c]">
            Tap any bar to inspect recent movement
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart view"
          className="inline-flex rounded-full bg-[#0d1412]/10 p-0.5 text-[10px] font-bold"
        >
          <button
            type="button"
            onClick={() => setMode('bars')}
            aria-pressed={mode === 'bars'}
            data-no-lift
            className={`rounded-full px-2.5 py-1 transition-all ${
              mode === 'bars'
                ? 'bg-[#0d1412] text-[#8ef5b0] shadow-xs'
                : 'text-[#0b2319]/80 hover:text-[#0b2319]'
            }`}
          >
            Bars
          </button>
          <button
            type="button"
            onClick={() => setMode('summary')}
            aria-pressed={mode === 'summary'}
            data-no-lift
            className={`rounded-full px-2.5 py-1 transition-all ${
              mode === 'summary'
                ? 'bg-[#0d1412] text-[#8ef5b0] shadow-xs'
                : 'text-[#0b2319]/80 hover:text-[#0b2319]'
            }`}
          >
            Ratio
          </button>
        </div>
      </div>

      {mode === 'bars' ? (
        <div className="relative z-10 mt-4">
          {/* Interactive Bar Chart (matches reel's striped inactive + glossy dark active bar + dark tooltip pill) */}
          <div className="flex h-36 items-end justify-between gap-2.5 pt-8 pb-1 sm:gap-4">
            {points.map((point, idx) => {
              const isSelected = idx === activeIdx;
              const pct = Math.max(20, Math.round((point.amount / maxAmount) * 100));
              return (
                <button
                  key={point.key}
                  type="button"
                  data-no-lift
                  onClick={() => setSelectedIndex(idx)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  aria-label={`${point.label}: ${point.amountText}`}
                  aria-pressed={isSelected}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d1412]"
                >
                  {/* Floating Obsidian Tooltip Pill */}
                  {isSelected ? (
                    <span className="animate-tooltip-pop pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#0d1412] px-2.5 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap text-white shadow-md tabular-nums">
                      {point.amountText}
                    </span>
                  ) : null}

                  <span
                    style={{
                      height: `${pct}%`,
                      animationDelay: `${idx * 65}ms`,
                    }}
                    className={`animate-bar-rise w-full max-w-[44px] rounded-t-2xl rounded-b-lg transition-all duration-300 ${
                      isSelected
                        ? 'bg-[#0d1412] shadow-lg shadow-emerald-950/25 ring-2 ring-white/50'
                        : 'mint-bar-striped bg-white/45 group-hover:bg-[#0d1412]/25'
                    }`}
                  />
                  <span
                    className={`mt-1.5 max-w-full truncate text-[10px] font-bold ${
                      isSelected ? 'text-[#0b2319]' : 'text-[#144730]/80'
                    }`}
                  >
                    {point.label}
                  </span>
                </button>
              );
            })}
          </div>

          {activePoint ? (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl bg-[#0d1412]/8 px-3 py-2 text-[11px] font-semibold text-[#0b2319]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-[#065f46]" aria-hidden="true" />
                <span>
                  {activePoint.kind === 'in' ? 'Inflow' : 'Outflow'} · {activePoint.label}
                </span>
              </span>
              <span className="font-mono font-bold tabular-nums">{activePoint.ref}</span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="relative z-10 mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/70 p-3.5 backdrop-blur-xs">
            <p className="text-[10px] font-extrabold tracking-wider text-[#144730] uppercase">
              Inflow Share
            </p>
            <p className="mt-1 text-2xl font-black tracking-tight text-[#0d1412] tabular-nums">
              {inShare}%
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#0d1412]/12">
              <div
                style={{ width: `${inShare}%` }}
                className="h-full rounded-full bg-[#0d1412] transition-all duration-500"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white/70 p-3.5 backdrop-blur-xs">
            <p className="text-[10px] font-extrabold tracking-wider text-[#144730] uppercase">
              Outflow Share
            </p>
            <p className="mt-1 text-2xl font-black tracking-tight text-[#0d1412] tabular-nums">
              {100 - inShare}%
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#0d1412]/12">
              <div
                style={{ width: `${100 - inShare}%` }}
                className="h-full rounded-full bg-[#047857] transition-all duration-500"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
