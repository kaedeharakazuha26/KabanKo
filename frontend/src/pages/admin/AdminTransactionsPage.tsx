import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ReceiptText,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { ReverseTransactionModal } from '../../components/ReverseTransactionModal';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { copyToClipboard, formatManilaDateTime, formatPhp } from '../../lib/format';
import { notifyAdminCountsChanged } from '../../lib/reportMeta';
import type {
  AdminTransactionDto,
  AdminTransactionTypeFilter,
  ExtractedApiError,
  PagedResponse,
  TransactionType,
} from '../../types/api';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 200;

const TYPE_TABS: { value: AdminTransactionTypeFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CASH_IN', label: 'Cash In' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'REVERSAL', label: 'Reversal' },
];

const TYPE_BADGE_MAP: Record<TransactionType, { label: string; className: string }> = {
  CASH_IN: {
    label: 'Cash In',
    className: 'border-brand-border bg-brand-soft text-brand',
  },
  TRANSFER: {
    label: 'Transfer',
    className: 'border-slate-300 bg-slate-100 text-ink-secondary',
  },
  REVERSAL: {
    label: 'Reversal',
    className: 'border-amber-200 bg-gold-soft text-amber-800',
  },
};

export function AdminTransactionsPage() {
  const { showToast } = useToast();
  const searchInputId = useId();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<AdminTransactionTypeFilter>('ALL');
  const [page, setPage] = useState(0);
  const [loadedData, setLoadedData] = useState<{
    type: AdminTransactionTypeFilter;
    response: PagedResponse<AdminTransactionDto>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [reversalTarget, setReversalTarget] = useState<AdminTransactionDto | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch) return;
    const timer = window.setTimeout(() => {
      setPage(0);
      setAppliedSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  const loadTransactions = useCallback(
    async (search: string, nextType: AdminTransactionTypeFilter, nextPage: number) => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setLoading(true);
      setError(null);

      try {
        const response = await api.get<PagedResponse<AdminTransactionDto>>('/admin/transactions', {
          params: {
            search,
            type: nextType,
            page: nextPage,
            size: PAGE_SIZE,
          },
        });
        if (requestIdRef.current === requestId) {
          setLoadedData({ type: nextType, response: response.data });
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
    },
    [],
  );

  useEffect(() => {
    void loadTransactions(appliedSearch, typeFilter, page);
  }, [appliedSearch, typeFilter, page, loadTransactions]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setPage(0);
    if (trimmed === appliedSearch) {
      void loadTransactions(trimmed, typeFilter, 0);
    } else {
      setAppliedSearch(trimmed);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setPage(0);
    setAppliedSearch('');
  };

  const handleTypeTabChange = (nextType: AdminTransactionTypeFilter) => {
    if (nextType === typeFilter) return;
    setTypeFilter(nextType);
    setPage(0);
    setLoading(true);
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

  const handleReversed = (reversalTx: AdminTransactionDto) => {
    setReversalTarget(null);
    showToast(
      `Transaction reversed (${reversalTx.referenceNumber}).`,
      reversalTx.reversedReferenceNumber
        ? `Compensating reversal posted for ${reversalTx.reversedReferenceNumber}.`
        : undefined,
      'success',
    );
    notifyAdminCountsChanged();
    void loadTransactions(appliedSearch, typeFilter, page);
  };

  const data = loadedData && loadedData.type === typeFilter ? loadedData.response : null;
  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Immutable platform-wide ledger of all customer cash-ins and transfers in Philippine Peso
          (₱).
        </p>
      </header>

      {/* Search & Filter Toolbar */}
      <div className="card-soft-solid flex flex-col gap-3 rounded-3xl p-4 shadow-xs lg:flex-row lg:items-end lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full lg:max-w-md">
          <label
            htmlFor={searchInputId}
            className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-secondary uppercase"
          >
            Search transactions
          </label>
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Reference number, username, or KBK account..."
              className="min-h-[42px] w-full rounded-lg border border-border-control bg-white py-2 pr-9 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
            {searchInput ? (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:bg-slate-100 hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>

        <div
          role="tablist"
          aria-label="Filter transactions by type"
          className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-1"
        >
          {TYPE_TABS.map((tab) => {
            const isSelected = typeFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleTypeTabChange(tab.value)}
                className={`min-h-[38px] flex-1 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-all sm:flex-none ${
                  isSelected
                    ? 'btn-kabanko-gradient text-white shadow-xs'
                    : 'text-ink-secondary hover:bg-emerald-100/60 hover:text-brand'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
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
            onClick={() => void loadTransactions(appliedSearch, typeFilter, page)}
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
                <ReceiptText className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-ink">No transactions found.</p>
              <p className="mt-1 text-xs text-ink-muted">
                Try another search term or transaction type filter.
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
                        Reference
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Type
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Sender
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Recipient
                      </th>
                      <th scope="col" className="px-4 py-3.5 text-right">
                        Amount
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Note
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Date &amp; Time
                      </th>
                      <th scope="col" className="px-4 py-3.5 text-right">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((tx) => {
                      const badge = TYPE_BADGE_MAP[tx.type] ?? TYPE_BADGE_MAP.CASH_IN;
                      const isCashIn = tx.type === 'CASH_IN';
                      const canReverse =
                        tx.status === 'COMPLETED' && tx.type !== 'REVERSAL' && !tx.reversed;
                      return (
                        <tr key={tx.referenceNumber} className="hover:bg-slate-50/80">
                          <td className="px-5 py-4 align-top whitespace-nowrap">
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
                            {tx.type === 'REVERSAL' && tx.reversedReferenceNumber ? (
                              <p className="mt-1 font-mono text-[10px] font-semibold text-amber-800 tabular-nums">
                                Reversal of {tx.reversedReferenceNumber}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-4 align-top whitespace-nowrap">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                              {tx.reversed ? (
                                <span className="inline-flex rounded-full border border-amber-200 bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Reversed
                                </span>
                              ) : null}
                            </div>
                            {tx.reversed && tx.reversalReferenceNumber ? (
                              <p className="mt-1 font-mono text-[10px] text-amber-800 tabular-nums">
                                {tx.reversalReferenceNumber}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-4 align-top">
                            {isCashIn ? (
                              <p className="text-xs font-semibold text-brand">System Cash-In</p>
                            ) : (
                              <>
                                <p className="font-semibold text-ink">
                                  {tx.sourceOwnerName || 'KabanKo Reversal'}
                                </p>
                                {tx.sourceAccountNumber ? (
                                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                                    {tx.sourceAccountNumber}
                                  </p>
                                ) : null}
                              </>
                            )}
                          </td>
                          <td className="px-4 py-4 align-top">
                            <p className="font-semibold text-ink">{tx.destinationOwnerName}</p>
                            <p className="font-mono text-xs text-ink-muted tabular-nums">
                              {tx.destinationAccountNumber}
                            </p>
                          </td>
                          <td
                            className={`px-4 py-4 text-right align-top font-bold whitespace-nowrap tabular-nums ${
                              tx.type === 'CASH_IN'
                                ? 'text-brand'
                                : tx.type === 'REVERSAL'
                                  ? 'text-amber-800'
                                  : 'text-ink'
                            }`}
                          >
                            {formatPhp(tx.amount)}
                          </td>
                          <td className="max-w-[180px] px-4 py-4 align-top text-xs text-ink-secondary">
                            <p className="truncate" title={tx.note ?? undefined}>
                              {tx.note || '—'}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-top text-xs whitespace-nowrap text-ink-muted">
                            {formatManilaDateTime(tx.createdAt)}
                          </td>
                          <td className="px-4 py-4 text-right align-top whitespace-nowrap">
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
                          <td className="px-5 py-4 text-right align-top whitespace-nowrap">
                            {canReverse ? (
                              <button
                                type="button"
                                onClick={() => setReversalTarget(tx)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                <span>Reverse</span>
                              </button>
                            ) : (
                              <span className="text-xs text-ink-subtle">—</span>
                            )}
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
                  const badge = TYPE_BADGE_MAP[tx.type] ?? TYPE_BADGE_MAP.CASH_IN;
                  const isCashIn = tx.type === 'CASH_IN';
                  const canReverse =
                    tx.status === 'COMPLETED' && tx.type !== 'REVERSAL' && !tx.reversed;
                  return (
                    <li key={tx.referenceNumber} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          {tx.reversed ? (
                            <span className="inline-flex rounded-full border border-amber-200 bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Reversed
                            </span>
                          ) : null}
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
                        <p
                          className={`text-base font-extrabold tabular-nums ${
                            tx.type === 'CASH_IN'
                              ? 'text-brand'
                              : tx.type === 'REVERSAL'
                                ? 'text-amber-800'
                                : 'text-ink'
                          }`}
                        >
                          {formatPhp(tx.amount)}
                        </p>
                      </div>

                      {tx.type === 'REVERSAL' && tx.reversedReferenceNumber ? (
                        <p className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums">
                          Reversal of {tx.reversedReferenceNumber}
                        </p>
                      ) : null}
                      {tx.reversed && tx.reversalReferenceNumber ? (
                        <p className="font-mono text-[11px] font-semibold text-amber-800 tabular-nums">
                          Reversed via {tx.reversalReferenceNumber}
                        </p>
                      ) : null}

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-[11px] font-medium text-ink-muted">Sender</p>
                          {isCashIn ? (
                            <p className="font-semibold text-brand">System Cash-In</p>
                          ) : (
                            <>
                              <p className="font-semibold text-ink">
                                {tx.sourceOwnerName || 'KabanKo Reversal'}
                              </p>
                              {tx.sourceAccountNumber ? (
                                <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                                  {tx.sourceAccountNumber}
                                </p>
                              ) : null}
                            </>
                          )}
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-ink-muted">Recipient</p>
                          <p className="font-semibold text-ink">{tx.destinationOwnerName}</p>
                          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {tx.destinationAccountNumber}
                          </p>
                        </div>
                      </div>

                      {tx.note ? (
                        <p className="text-xs text-ink-secondary">{tx.note}</p>
                      ) : null}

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
                        <span className="text-[11px]">{formatManilaDateTime(tx.createdAt)}</span>
                      </div>

                      {canReverse ? (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setReversalTarget(tx)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reverse</span>
                          </button>
                        </div>
                      ) : null}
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

      <ReverseTransactionModal
        transaction={reversalTarget}
        onClose={() => setReversalTarget(null)}
        onReversed={handleReversed}
      />
    </div>
  );
}
