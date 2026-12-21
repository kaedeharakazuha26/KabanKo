import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
} from 'lucide-react';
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
  { label: string; badgeClass: string; prefix: '+' | '-' | ''; amountClass: string }
> = {
  CASH_IN: {
    label: 'Cash In',
    badgeClass: 'bg-brand-soft text-brand border-brand-border',
    prefix: '+',
    amountClass: 'text-brand',
  },
  INCOMING: {
    label: 'Incoming',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    prefix: '+',
    amountClass: 'text-brand',
  },
  OUTGOING: {
    label: 'Outgoing',
    badgeClass: 'bg-slate-100 text-ink-secondary border-border',
    prefix: '-',
    amountClass: 'text-ink',
  },
  REVERSAL: {
    label: 'Reversal',
    badgeClass: 'bg-gold-soft text-amber-800 border-amber-200',
    prefix: '',
    amountClass: 'text-amber-800',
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
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Your append-only ledger of cash-ins and transfers in Philippine Peso (₱).
        </p>
      </header>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter transactions"
        className="flex flex-wrap gap-2 rounded-xl border border-border bg-surface-card p-1.5"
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
              className={`min-h-[40px] flex-1 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors sm:flex-none ${
                isSelected
                  ? 'bg-brand text-white'
                  : 'text-ink-secondary hover:bg-slate-100 hover:text-ink'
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
          className="flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-5 text-danger-text sm:flex-row sm:items-center sm:justify-between"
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
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {error && !data ? null : (
        <section className="card-soft-solid overflow-hidden rounded-3xl">
        {loading ? (
          <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading transactions">
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-muted">
              <History className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-semibold text-ink">{COPY.emptyActivity}</p>
            <p className="mt-1 text-xs text-ink-muted">
              Try another filter or complete a transaction to populate this view.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-surface text-xs font-semibold tracking-wide text-ink-muted uppercase">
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
                      <tr key={tx.referenceNumber} className="hover:bg-slate-50/80">
                        <td className="px-5 py-4 align-top whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
                          >
                            {style.label}
                          </span>
                        </td>
                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                              {tx.referenceNumber}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyRef(tx.referenceNumber)}
                              aria-label={`Copy reference ${tx.referenceNumber}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-slate-200 hover:text-ink"
                            >
                              {copiedRef === tx.referenceNumber ? (
                                <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="max-w-xs px-4 py-4 align-top">
                          <p className="font-semibold text-ink">{tx.counterpartyName}</p>
                          {tx.counterpartyAccountNumber ? (
                            <p className="font-mono text-xs text-ink-muted tabular-nums">
                              {tx.counterpartyAccountNumber}
                            </p>
                          ) : null}
                          {tx.note ? (
                            <p className="mt-0.5 truncate text-xs text-ink-secondary">{tx.note}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-4 align-top text-xs whitespace-nowrap text-ink-muted">
                          {formatManilaDateTime(tx.createdAt)}
                        </td>
                        <td
                          className={`px-4 py-4 text-right align-top font-bold whitespace-nowrap tabular-nums ${style.amountClass}`}
                        >
                          {style.prefix}
                          {formatPhp(tx.amount)}
                        </td>
                        <td className="px-4 py-4 text-right align-top font-medium whitespace-nowrap text-ink-secondary tabular-nums">
                          {formatPhp(tx.balanceAfter)}
                        </td>
                        <td className="px-5 py-4 text-right align-top whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              tx.status === 'COMPLETED'
                                ? 'border-brand-border bg-brand-soft text-brand'
                                : 'border-danger-border bg-danger-bg text-danger-text'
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
                        >
                          {style.label}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            tx.status === 'COMPLETED'
                              ? 'border-brand-border bg-brand-soft text-brand'
                              : 'border-danger-border bg-danger-bg text-danger-text'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                      <p className={`text-base font-extrabold tabular-nums ${style.amountClass}`}>
                        {style.prefix}
                        {formatPhp(tx.amount)}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-ink">{tx.counterpartyName}</p>
                      {tx.counterpartyAccountNumber ? (
                        <p className="font-mono text-xs text-ink-muted tabular-nums">
                          {tx.counterpartyAccountNumber}
                        </p>
                      ) : null}
                      {tx.note ? (
                        <p className="mt-0.5 text-xs text-ink-secondary">{tx.note}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-xs text-ink-muted">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-medium tabular-nums">
                          {tx.referenceNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyRef(tx.referenceNumber)}
                          aria-label={`Copy reference ${tx.referenceNumber}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-slate-200 hover:text-ink"
                        >
                          {copiedRef === tx.referenceNumber ? (
                            <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <span className="tabular-nums">Bal: {formatPhp(tx.balanceAfter)}</span>
                    </div>
                    <p className="text-[11px] text-ink-muted">{formatManilaDateTime(tx.createdAt)}</p>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {/* Pagination */}
        {data && data.totalElements > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3.5">
            <p className="text-xs font-medium text-ink-muted tabular-nums">
              Page {data.page + 1} of {Math.max(1, totalPages)} &middot; {data.totalElements}{' '}
              {data.totalElements === 1 ? 'record' : 'records'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                disabled={data.first || loading}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border-control bg-surface-card px-3 text-xs font-semibold text-ink transition-colors hover:bg-slate-100 disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => setPage((prev) => prev + 1)}
                disabled={data.last || loading}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border-control bg-surface-card px-3 text-xs font-semibold text-ink transition-colors hover:bg-slate-100 disabled:opacity-50"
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
