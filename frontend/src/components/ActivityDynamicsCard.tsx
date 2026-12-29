import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, PieChart, BarChart3, RotateCcw } from 'lucide-react';
import { formatPhp } from '../lib/format';
import type { TransactionHistoryItemDto } from '../types/api';

interface ActivityDynamicsCardProps {
  transactions: TransactionHistoryItemDto[];
  totalCashIn: string | number;
  totalReceivedIn: string | number;
  totalTransferredOut: string | number;
}

interface Slice {
  key: string;
  label: string;
  amount: number;
  color: string;
  textDark?: boolean;
  icon: 'in' | 'recv' | 'out' | 'rev';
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
 * Signature Deep Charcoal Neo-Brutalist Activity & Flow card:
 * thick multi-segment Donut Chart (Acid Lime, Lavender, Hot Pink, Tangerine)
 * with centered bold peso total + borderless colored-circle category rows
 * and an interactive Bars toggle.
 */
export function ActivityDynamicsCard({
  transactions,
  totalCashIn,
  totalReceivedIn,
  totalTransferredOut,
}: ActivityDynamicsCardProps) {
  const [mode, setMode] = useState<'donut' | 'bars'>('donut');

  const reversalSum = useMemo(
    () =>
      transactions
        .filter((tx) => tx.direction === 'REVERSAL')
        .reduce((acc, tx) => acc + (Number(tx.amount) || 0), 0),
    [transactions],
  );

  const slices = useMemo<Slice[]>(() => {
    const items: Slice[] = [
      {
        key: 'cash-in',
        label: 'Cash In',
        amount: Math.max(0, Number(totalCashIn) || 0),
        color: '#D8FF54',
        textDark: true,
        icon: 'in',
      },
      {
        key: 'received',
        label: 'Received',
        amount: Math.max(0, Number(totalReceivedIn) || 0),
        color: '#C575F8',
        textDark: true,
        icon: 'recv',
      },
      {
        key: 'sent',
        label: 'Sent Out',
        amount: Math.max(0, Number(totalTransferredOut) || 0),
        color: '#F44398',
        textDark: false,
        icon: 'out',
      },
    ];
    if (reversalSum > 0) {
      items.push({
        key: 'reversals',
        label: 'Reversals',
        amount: reversalSum,
        color: '#FF9B3D',
        textDark: true,
        icon: 'rev',
      });
    }
    return items;
  }, [totalCashIn, totalReceivedIn, totalTransferredOut, reversalSum]);

  const totalVolume = slices.reduce((sum, s) => sum + s.amount, 0);
  const netIn = (Number(totalCashIn) || 0) + (Number(totalReceivedIn) || 0);
  const inShare = totalVolume > 0 ? Math.round((netIn / totalVolume) * 100) : 100;

  // Build SVG Donut stroke-dasharray geometry
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    if (totalVolume <= 0) return [];
    let offset = 0;
    return slices
      .filter((s) => s.amount > 0)
      .map((s) => {
        const fraction = s.amount / totalVolume;
        const length = Math.max(4, fraction * circumference);
        const seg = {
          ...s,
          pct: Math.round(fraction * 100),
          dashArray: `${length} ${circumference - length}`,
          dashOffset: -offset,
        };
        offset += length;
        return seg;
      });
  }, [slices, totalVolume, circumference]);

  const barPoints = useMemo(() => {
    if (transactions.length === 0) {
      return slices.map((s) => ({
        key: s.key,
        label: s.label.split(' ')[0],
        amount: s.amount,
        amountText: formatCompactPeso(s.amount),
        color: s.color,
      }));
    }
    return [...transactions]
      .slice(0, 5)
      .reverse()
      .map((tx, idx) => {
        const color =
          tx.direction === 'CASH_IN'
            ? '#D8FF54'
            : tx.direction === 'INCOMING'
              ? '#C575F8'
              : tx.direction === 'REVERSAL'
                ? '#FF9B3D'
                : '#F44398';
        const shortName =
          tx.direction === 'CASH_IN'
            ? 'Top up'
            : tx.counterpartyName.split(' ')[0] || `Tx ${idx + 1}`;
        return {
          key: tx.referenceNumber,
          label: shortName.slice(0, 8),
          amount: Number(tx.amount) || 0,
          amountText: formatCompactPeso(Number(tx.amount) || 0),
          color,
        };
      });
  }, [transactions, slices]);

  const maxBar = Math.max(1, ...barPoints.map((b) => b.amount));
  const [activeBarIdx, setActiveBarIdx] = useState(0);
  const safeBarIdx = activeBarIdx < barPoints.length ? activeBarIdx : 0;

  return (
    <section
      aria-label="Activity dynamics"
      className="relative overflow-hidden rounded-[2rem] bg-[#181818] p-5 text-white shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-black tracking-tight text-white">Your Flow</h2>
          <p className="mt-0.5 text-[11px] font-medium text-white/60">
            Lifetime peso breakdown across categories
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart view"
          className="inline-flex rounded-full bg-white/10 p-0.5 text-[10px] font-extrabold"
        >
          <button
            type="button"
            onClick={() => setMode('donut')}
            aria-pressed={mode === 'donut'}
            data-no-lift
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-all ${
              mode === 'donut'
                ? 'bg-[#D8FF54] text-[#181818]'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <PieChart className="h-3 w-3" aria-hidden="true" />
            <span>Donut</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('bars')}
            aria-pressed={mode === 'bars'}
            data-no-lift
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-all ${
              mode === 'bars'
                ? 'bg-[#D8FF54] text-[#181818]'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <BarChart3 className="h-3 w-3" aria-hidden="true" />
            <span>Bars</span>
          </button>
        </div>
      </div>

      {mode === 'donut' ? (
        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
          {/* Thick Multi-Segment Neo-Brutalist Donut */}
          <div className="relative h-40 w-40 shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="17"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="17"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  className="transition-all duration-500"
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
              <span className="text-[9.5px] font-bold tracking-wider text-white/55 uppercase">
                Total
              </span>
              <span className="mt-0.5 text-[12.5px] leading-tight font-black text-white tabular-nums">
                {formatCompactPeso(totalVolume)}
              </span>
              <span className="mt-1 rounded-full bg-[#D8FF54] px-2 py-0.5 text-[9px] font-black text-[#181818] tabular-nums">
                ▲ {inShare}% in
              </span>
            </div>
          </div>

          {/* Borderless Category Breakdown Rows (note: avoid literal "Total Cash In" strings) */}
          <ul className="w-full min-w-0 flex-1 space-y-2.5">
            {slices.map((slice) => {
              const pct = totalVolume > 0 ? Math.round((slice.amount / totalVolume) * 100) : 0;
              return (
                <li
                  key={slice.key}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.06] px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{ backgroundColor: slice.color }}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        slice.textDark ? 'text-[#181818]' : 'text-white'
                      }`}
                    >
                      {slice.icon === 'out' ? (
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      ) : slice.icon === 'rev' ? (
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="truncate text-xs font-extrabold text-white">
                      {slice.label}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-black text-white tabular-nums">
                      {formatPhp(slice.amount)}
                    </span>
                    <span className="w-8 text-right text-[10px] font-bold text-white/55 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex h-36 items-end justify-between gap-2.5 pt-8 pb-1 sm:gap-4">
            {barPoints.map((point, idx) => {
              const selected = idx === safeBarIdx;
              const pct = Math.max(18, Math.round((point.amount / maxBar) * 100));
              return (
                <button
                  key={point.key}
                  type="button"
                  data-no-lift
                  onClick={() => setActiveBarIdx(idx)}
                  onMouseEnter={() => setActiveBarIdx(idx)}
                  aria-label={`${point.label}: ${point.amountText}`}
                  aria-pressed={selected}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8FF54]"
                >
                  {selected ? (
                    <span className="animate-tooltip-pop pointer-events-none absolute -top-7 left-1/2 z-20 -translate-x-1/2 rounded-full bg-white px-2.5 py-0.5 font-mono text-[10px] font-black whitespace-nowrap text-[#181818] shadow-md tabular-nums">
                      {point.amountText}
                    </span>
                  ) : null}
                  <span
                    style={{
                      height: `${pct}%`,
                      backgroundColor: selected ? point.color : 'rgba(255,255,255,0.16)',
                      animationDelay: `${idx * 65}ms`,
                    }}
                    className="animate-bar-rise w-full max-w-[44px] rounded-t-2xl rounded-b-lg transition-all duration-300"
                  />
                  <span
                    className={`mt-1.5 max-w-full truncate text-[10px] font-bold ${
                      selected ? 'text-[#D8FF54]' : 'text-white/55'
                    }`}
                  >
                    {point.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
