import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  RotateCcw,
} from 'lucide-react';
import { BaryaAvatar } from '../../components/BaryaMascot';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { copyToClipboard, formatManilaDateTime, formatPhp } from '../../lib/format';
import type {
  ExtractedApiError,
  PagedResponse,
  TransactionDirection,
  TransactionFilter,
  TransactionHistoryItemDto,
} from '../../types/api';

const PAGE_SIZE = 20;

const FILTER_TABS: { value: TransactionFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CASH_IN', label: 'Cash In' },
  { value: 'INCOMING', label: 'Incoming' },
  { value: 'OUTGOING', label: 'Outgoing' },
];

const DIRECTION_STYLES: Record<
  TransactionDirection,
  {
    label: string;
    iconBg: string;
    badgeClass: string;
    prefix: '+' | '-' | '';
    amountClass: string;
  }
> = {
  CASH_IN: {
    label: 'Cash In',
    iconBg: 'bg-[#D8FF54] text-[#181818]',
    badgeClass: 'bg-[#D8FF54]/45 text-[#181818] border-[#181818]/15 dark:bg-[#D8FF54]/20 dark:text-[#D8FF54] dark:border-[#D8FF54]/30',
    prefix: '+',
    amountClass: 'text-[#181818] dark:text-[#D8FF54]',
  },
  INCOMING: {
    label: 'Incoming',
    iconBg: 'bg-[#C575F8] text-[#181818]',
    badgeClass: 'bg-[#C575F8]/25 text-[#581c87] border-[#C575F8]/40 dark:text-[#e9c4ff]',
    prefix: '+',
    amountClass: 'text-[#7e22ce] dark:text-[#C575F8]',
  },
  OUTGOING: {
    label: 'Outgoing',
    iconBg: 'bg-[#F44398] text-white',
    badgeClass: 'bg-[#F44398]/15 text-[#9d174d] border-[#F44398]/30 dark:text-[#fda4af]',
    prefix: '-',
    amountClass: 'text-ink',
  },
  REVERSAL: {
    label: 'Reversal',
    iconBg: 'bg-[#FF9B3D] text-[#181818]',
    badgeClass: 'bg-[#FF9B3D]/20 text-[#9a3412] border-[#FF9B3D]/35 dark:text-[#fdba74]',
    prefix: '',
    amountClass: 'text-[#b45309] dark:text-[#FF9B3D]',
  },
};

export function TransactionsPage() {
  const { showToast } = useToast();

  const [filter, setFilter] = useState<TransactionFilter>('ALL');
  const [page, setPage] = useState(0);
  const [loadedData, setLoadedData] = useState<{
    filter: TransactionFilter;
    response: PagedResponse<TransactionHistoryItemDto>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const loadTransactions = useCallback(async (nextFilter: TransactionFilter, nextPage: number) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError(null);

    try {
      const response = await api.get<PagedResponse<TransactionHistoryItemDto>>(
        '/customer/transactions',
        {
          params: {
            filter: nextFilter,
            page: nextPage,
            size: PAGE_SIZE,
          },
        },
      );
      if (requestIdRef.current === requestId) {
        setLoadedData({ filter: nextFilter, response: response.data });
      }
    } catch (err) {
      if (requestIdRef.current === requestId) {
        setLoadedData(null);
        setError(extractApiError(err));
      }
    } finally {
      if (requestIdRef.current === requestId) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadTransactions(filter, page);
  }, [filter, page, loadTransactions]);

  const handleFilterChange = (nextFilter: TransactionFilter) => {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    setPage(0);
    setLoadedData(null);
    setError(null);
  };

  const handleCopyRef = async (referenceNumber: string) => {
    const copied = await copyToClipboard(referenceNumber);
    if (copied) {
      setCopiedRef(referenceNumber);
      showToast('Reference number copied.', undefined, 'info');
      window.setTimeout(() => {
        setCopiedRef((prev) => (prev === referenceNumber ? null : prev));
      }, 1800);
    } else {
      showToast('Could not copy reference number.', 'Select it manually instead.', 'error');
    }
  };

  const data = loadedData && loadedData.filter === filter ? loadedData.response : null;
  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-5">
      {/* Bold Charcoal Ledger Hero */}
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-[2rem] bg-[#181818] p-5 text-white shadow-lg sm:p-6">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D8FF54] px-2.5 py-0.5 text-[10px] font-black tracking-widest text-[#181818] uppercase">
            <History className="h-3 w-3" aria-hidden="true" />
            <span>Append-only Ledger</span>
          </span>
          <h1 className="pt-0.5 text-3xl leading-tight font-black tracking-tight sm:text-[2.15rem]">
            Transactions <span className="font-serif-accent text-[#D8FF54]">history.</span>
          </h1>
          <p className="text-xs font-medium text-white/65 sm:text-sm">
            Every completed peso movement in Philippine Peso (₱).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#D8FF54]" aria-hidden="true" />
            <span>{data ? `${data.totalElements} records` : 'Live ledger'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-white/80">
            <span className="h-2 w-2 rounded-full bg-[#C575F8]" aria-hidden="true" />
            <span>Asia/Manila</span>
          </span>
        </div>
      </header>

      {/* Filter Tab Pills */}
      <div
        role="tablist"
        aria-label="Filter transactions"
        className="flex flex-wrap gap-1.5 rounded-full border border-border bg-surface-elevated p-1.5"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = filter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleFilterChange(tab.value)}
              className={`min-h-[38px] flex-1 rounded-full px-4 text-xs font-extrabold whitespace-nowrap transition-all sm:flex-none sm:text-sm ${
                isSelected
                  ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                  : 'text-ink-secondary hover:bg-surface hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-danger-border bg-danger-bg p-5 text-danger-text sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold">{error.message}</p>
              {error.wittyMessage ? (
                <p className="mt-0.5 text-xs leading-relaxed">{error.wittyMessage}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadTransactions(filter, page)}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-full border border-danger-border bg-white px-4 text-xs font-bold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {error && !data ? null : (
        <section className="neo-card overflow-hidden rounded-[2rem]">
          {loading ? (
            <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading transactions">
              <div className="h-14 animate-pulse rounded-2xl bg-surface" />
              <div className="h-14 animate-pulse rounded-2xl bg-surface" />
              <div className="h-14 animate-pulse rounded-2xl bg-surface" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <BaryaAvatar size="lg" ring="mint" />
              <p className="mt-4 text-sm font-black text-ink">{COPY.emptyActivity}</p>
              <p className="mt-1 text-xs text-ink-muted">
                Try another filter or complete a transaction to populate this view.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border bg-surface text-[11px] font-black tracking-wider text-ink-muted uppercase">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">
                        Type
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Reference
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Counterparty &amp; Note
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Date &amp; Time
                      </th>
                      <th scope="col" className="px-4 py-3.5 text-right">
                        Amount
                      </th>
                      <th scope="col" className="px-4 py-3.5 text-right">
                        Balance After
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((tx) => {
                      const style = DIRECTION_STYLES[tx.direction] ?? DIRECTION_STYLES.CASH_IN;
                      return (
                        <tr key={tx.referenceNumber} className="transition-colors hover:bg-surface/60">
                          <td className="px-5 py-4 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
                              >
                                {tx.direction === 'OUTGOING' ? (
                                  <ArrowUpRight className="h-4 w-4" />
                                ) : tx.direction === 'REVERSAL' ? (
                                  <RotateCcw className="h-3.5 w-3.5" />
                                ) : (
                                  <ArrowDownLeft className="h-4 w-4" />
                                )}
                              </span>
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.badgeClass}`}
                              >
                                {style.label}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-ink tabular-nums">
                                {tx.referenceNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyRef(tx.referenceNumber)}
                                aria-label={`Copy reference ${tx.referenceNumber}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[#D8FF54] hover:text-[#181818]"
                              >
                                {copiedRef === tx.referenceNumber ? (
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="max-w-xs px-4 py-4 align-middle">
                            <p className="font-bold text-ink">{tx.counterpartyName}</p>
                            {tx.counterpartyAccountNumber ? (
                              <p className="font-mono text-xs text-ink-muted tabular-nums">
                                {tx.counterpartyAccountNumber}
                              </p>
                            ) : null}
                            {tx.note ? (
                              <p className="mt-0.5 truncate text-xs text-ink-secondary">{tx.note}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-4 align-middle text-xs whitespace-nowrap text-ink-muted">
                            {formatManilaDateTime(tx.createdAt)}
                          </td>
                          <td
                            className={`px-4 py-4 text-right align-middle font-black whitespace-nowrap tabular-nums ${style.amountClass}`}
                          >
                            {style.prefix}
                            {formatPhp(tx.amount)}
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-semibold whitespace-nowrap text-ink-secondary tabular-nums">
                            {formatPhp(tx.balanceAfter)}
                          </td>
                          <td className="px-5 py-4 text-right align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                tx.status === 'COMPLETED'
                                  ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                                  : 'bg-[#F44398] text-white'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <ul className="divide-y divide-border md:hidden">
                {items.map((tx) => {
                  const style = DIRECTION_STYLES[tx.direction] ?? DIRECTION_STYLES.CASH_IN;
                  return (
                    <li key={tx.referenceNumber} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
                          >
                            {tx.direction === 'OUTGOING' ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : tx.direction === 'REVERSAL' ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDownLeft className="h-4 w-4" />
                            )}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badgeClass}`}
                            >
                              {style.label}
                            </span>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase ${
                                tx.status === 'COMPLETED'
                                  ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                                  : 'bg-[#F44398] text-white'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </div>
                        </div>
                        <p className={`text-base font-black tabular-nums ${style.amountClass}`}>
                          {style.prefix}
                          {formatPhp(tx.amount)}
                        </p>
                      </div>

                      <div className="pl-11">
                        <p className="text-sm font-bold text-ink">{tx.counterpartyName}</p>
                        {tx.counterpartyAccountNumber ? (
                          <p className="font-mono text-xs text-ink-muted tabular-nums">
                            {tx.counterpartyAccountNumber}
                          </p>
                        ) : null}
                        {tx.note ? (
                          <p className="mt-0.5 text-xs text-ink-secondary">{tx.note}</p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 pl-11 text-xs text-ink-muted">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold tabular-nums">
                            {tx.referenceNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyRef(tx.referenceNumber)}
                            aria-label={`Copy reference ${tx.referenceNumber}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-[#D8FF54] hover:text-[#181818]"
                          >
                            {copiedRef === tx.referenceNumber ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        <span className="font-semibold tabular-nums">Bal: {formatPhp(tx.balanceAfter)}</span>
                      </div>
                      <p className="pl-11 text-[11px] text-ink-muted">{formatManilaDateTime(tx.createdAt)}</p>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {/* Pagination */}
          {data && data.totalElements > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3.5">
              <p className="text-xs font-bold text-ink-muted tabular-nums">
                Page {data.page + 1} of {Math.max(1, totalPages)} &middot; {data.totalElements}{' '}
                {data.totalElements === 1 ? 'record' : 'records'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  disabled={data.first || loading}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-surface-elevated px-3.5 text-xs font-bold text-ink transition-colors hover:bg-[#D8FF54] hover:text-[#181818] disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={data.last || loading}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-border bg-surface-elevated px-3.5 text-xs font-bold text-ink transition-colors hover:bg-[#D8FF54] hover:text-[#181818] disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}
