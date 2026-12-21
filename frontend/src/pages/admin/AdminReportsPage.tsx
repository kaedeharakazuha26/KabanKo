import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { ReverseTransactionModal } from '../../components/ReverseTransactionModal';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { copyToClipboard, formatManilaDateTime, formatPhp } from '../../lib/format';
import {
  notifyAdminCountsChanged,
  REPORT_CATEGORY_LABELS,
  REPORT_STATUS_STYLES,
} from '../../lib/reportMeta';
import type {
  AdminProblemReportDto,
  AdminReportStatusFilter,
  AdminTransactionDto,
  ExtractedApiError,
  PagedResponse,
  ReportStatus,
  TransactionType,
} from '../../types/api';

const PAGE_SIZE = 20;

const STATUS_TABS: { value: AdminReportStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_REVIEW', label: 'In Review' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'REJECTED', label: 'Rejected' },
];

const TX_TYPE_BADGES: Record<TransactionType, { label: string; className: string }> = {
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

export function AdminReportsPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<AdminReportStatusFilter>('ALL');
  const [page, setPage] = useState(0);
  const [loadedData, setLoadedData] = useState<{
    status: AdminReportStatusFilter;
    response: PagedResponse<AdminProblemReportDto>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);

  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});
  const [updatingReportId, setUpdatingReportId] = useState<number | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [reversalTarget, setReversalTarget] = useState<{
    transaction: AdminTransactionDto;
    reportId: number;
  } | null>(null);

  const requestIdRef = useRef(0);

  const loadReports = useCallback(async (nextStatus: AdminReportStatusFilter, nextPage: number) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setError(null);

    try {
      const response = await api.get<PagedResponse<AdminProblemReportDto>>('/admin/reports-inbox', {
        params: {
          status: nextStatus,
          page: nextPage,
          size: PAGE_SIZE,
        },
      });
      if (requestIdRef.current === requestId) {
        setLoadedData({ status: nextStatus, response: response.data });
        setNoteDrafts((prev) => {
          const next = { ...prev };
          for (const report of response.data.content) {
            if (next[report.id] === undefined) {
              next[report.id] = report.adminNote ?? '';
            }
          }
          return next;
        });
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
    void loadReports(statusFilter, page);
  }, [statusFilter, page, loadReports]);

  const handleTabChange = (nextStatus: AdminReportStatusFilter) => {
    if (nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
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

  const handleUpdateStatus = async (report: AdminProblemReportDto, nextStatus: ReportStatus) => {
    setUpdatingReportId(report.id);
    try {
      const draftNote = (noteDrafts[report.id] ?? report.adminNote ?? '').trim();
      const { data: updated } = await api.patch<AdminProblemReportDto>(
        `/admin/reports-inbox/${report.id}`,
        {
          status: nextStatus,
          ...(draftNote ? { adminNote: draftNote } : {}),
        },
      );
      setNoteDrafts((prev) => ({ ...prev, [report.id]: updated.adminNote ?? '' }));
      showToast(
        `Report marked ${REPORT_STATUS_STYLES[nextStatus].label}.`,
        `Ticket #${report.id} updated.`,
        'success',
      );
      notifyAdminCountsChanged();
      void loadReports(statusFilter, page);
    } catch (err) {
      const extracted = extractApiError(err);
      showToast(extracted.message, extracted.wittyMessage, 'error');
    } finally {
      setUpdatingReportId(null);
    }
  };

  const handleReversed = (reversalTx: AdminTransactionDto) => {
    const reportId = reversalTarget?.reportId;
    setReversalTarget(null);
    showToast(
      `Transaction reversed (${reversalTx.referenceNumber}).`,
      reportId ? `Report #${reportId} marked Resolved.` : undefined,
      'success',
    );
    notifyAdminCountsChanged();
    void loadReports(statusFilter, page);
  };

  const data = loadedData && loadedData.status === statusFilter ? loadedData.response : null;
  const items = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Problem Reports
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Fixing kaban mysteries one ticket at a time.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadReports(statusFilter, page)}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-emerald-200 bg-white/90 px-4 text-sm font-bold text-ink shadow-xs transition-colors hover:bg-emerald-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 text-brand ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </header>

      {/* Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter problem reports by status"
        className="card-soft-solid flex flex-wrap gap-1.5 rounded-3xl p-2 shadow-xs"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleTabChange(tab.value)}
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
            onClick={() => void loadReports(statusFilter, page)}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {error && !data ? null : (
        <section className="space-y-4">
          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading problem reports">
              <div className="h-44 animate-pulse rounded-3xl bg-white/80" />
              <div className="h-44 animate-pulse rounded-3xl bg-white/80" />
            </div>
          ) : items.length === 0 ? (
            <div className="card-soft-solid flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-brand">
                <Flag className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-ink">No problem reports found.</p>
              <p className="mt-1 text-xs text-ink-muted">
                Every kaban in this filter queue is spotless right now.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((report) => {
                const statusStyle = REPORT_STATUS_STYLES[report.status] ?? REPORT_STATUS_STYLES.OPEN;
                const tx = report.attachedTransaction;
                const canReverse = Boolean(
                  tx && tx.status === 'COMPLETED' && tx.type !== 'REVERSAL' && !tx.reversed,
                );
                const isUpdating = updatingReportId === report.id;

                return (
                  <li
                    key={report.id}
                    className="card-soft-solid space-y-4 rounded-3xl p-5 sm:p-6"
                  >
                    {/* Header Metadata */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusStyle.className}`}
                          >
                            {statusStyle.label}
                          </span>
                          <span className="inline-flex rounded-full border border-emerald-100 bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                            {REPORT_CATEGORY_LABELS[report.category] ?? report.category}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-ink-muted tabular-nums">
                            Ticket #{report.id}
                          </span>
                        </div>
                        <h2 className="text-lg font-extrabold text-ink">{report.title}</h2>
                        <p className="text-xs text-ink-muted">
                          <span className="font-bold text-ink-secondary">{report.reporterName}</span>
                          {' · '}
                          <span>{report.reporterEmail}</span>
                          {report.reporterAccountNumber ? (
                            <>
                              {' · '}
                              <span className="font-mono font-semibold tabular-nums">
                                {report.reporterAccountNumber}
                              </span>
                            </>
                          ) : null}
                        </p>
                      </div>
                      <span className="text-xs whitespace-nowrap text-ink-muted">
                        {formatManilaDateTime(report.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {report.description}
                    </p>

                    {/* Attached Transaction Card */}
                    {tx ? (
                      <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/75 via-white to-amber-50/45 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                  (TX_TYPE_BADGES[tx.type] ?? TX_TYPE_BADGES.CASH_IN).className
                                }`}
                              >
                                {(TX_TYPE_BADGES[tx.type] ?? TX_TYPE_BADGES.CASH_IN).label}
                              </span>
                              <span className="font-mono text-xs font-bold text-ink tabular-nums">
                                {tx.referenceNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopyRef(tx.referenceNumber)}
                                aria-label={`Copy reference ${tx.referenceNumber}`}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-emerald-100 hover:text-brand"
                              >
                                {copiedRef === tx.referenceNumber ? (
                                  <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  tx.status === 'COMPLETED'
                                    ? 'border-brand-border bg-brand-soft text-brand'
                                    : 'border-danger-border bg-danger-bg text-danger-text'
                                }`}
                              >
                                {tx.status}
                              </span>
                            </div>

                            <p className="text-xs text-ink-secondary">
                              <span className="font-semibold text-ink">
                                {tx.type === 'CASH_IN'
                                  ? 'System Cash-In'
                                  : tx.sourceOwnerName || 'Unknown'}
                              </span>
                              {' → '}
                              <span className="font-semibold text-ink">
                                {tx.destinationOwnerName}
                              </span>
                              <span className="ml-2 font-mono text-[11px] text-ink-muted tabular-nums">
                                ({tx.destinationAccountNumber})
                              </span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <p className="text-base font-black text-ink tabular-nums">
                              {formatPhp(tx.amount)}
                            </p>
                            {tx.reversed ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-gold-soft px-3 py-1 text-xs font-bold text-amber-800">
                                Reversed
                                {tx.reversalReferenceNumber ? (
                                  <span className="font-mono text-[11px] tabular-nums">
                                    ({tx.reversalReferenceNumber})
                                  </span>
                                ) : null}
                              </span>
                            ) : canReverse ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setReversalTarget({ transaction: tx, reportId: report.id })
                                }
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-amber-700 px-4 text-xs font-bold text-white transition-colors hover:bg-amber-800"
                              >
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reverse Transaction</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : report.transactionReference ? (
                      <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50/70 px-3 py-1 text-xs text-amber-900">
                        <span>Attached ref:</span>
                        <span className="font-mono font-bold tabular-nums">
                          {report.transactionReference}
                        </span>
                        <span className="text-ink-muted">(not found)</span>
                      </div>
                    ) : null}

                    {/* Inline Resolution Controls */}
                    <div className="space-y-3 border-t border-emerald-100 pt-4">
                      <div>
                        <label
                          htmlFor={`admin-note-${report.id}`}
                          className="block text-xs font-bold text-ink-secondary"
                        >
                          Admin note
                        </label>
                        <textarea
                          id={`admin-note-${report.id}`}
                          rows={2}
                          maxLength={1000}
                          value={noteDrafts[report.id] ?? report.adminNote ?? ''}
                          onChange={(event) =>
                            setNoteDrafts((prev) => ({ ...prev, [report.id]: event.target.value }))
                          }
                          placeholder="Add context or resolution notes visible to the customer..."
                          className="mt-1 block w-full rounded-xl border border-border-control bg-white px-3.5 py-2 text-xs text-ink placeholder:text-ink-subtle focus:border-brand"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-[11px] text-ink-muted">
                          {report.resolvedByUsername && report.resolvedAt ? (
                            <>
                              Updated by <span className="font-semibold">{report.resolvedByUsername}</span>
                              {' · '}
                              {formatManilaDateTime(report.resolvedAt)}
                            </>
                          ) : (
                            'Pick a status to update this ticket.'
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateStatus(report, 'IN_REVIEW')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-50"
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            <span>In Review</span>
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateStatus(report, 'RESOLVED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover disabled:opacity-50"
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            <span>Resolve</span>
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleUpdateStatus(report, 'REJECTED')}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-danger-border bg-danger-bg px-3.5 text-xs font-bold text-danger-text hover:bg-red-100 disabled:opacity-50"
                          >
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : null}
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Pagination */}
          {data && data.totalElements > 0 ? (
            <div className="card-soft-solid flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
              <p className="text-xs font-medium text-ink-muted tabular-nums">
                Page {data.page + 1} of {Math.max(1, totalPages)} &middot; {data.totalElements}{' '}
                {data.totalElements === 1 ? 'report' : 'reports'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  disabled={data.first || loading}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border-control bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-100 disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={data.last || loading}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border-control bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-100 disabled:opacity-50"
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
        transaction={reversalTarget?.transaction ?? null}
        reportId={reversalTarget?.reportId}
        onClose={() => setReversalTarget(null)}
        onReversed={handleReversed}
      />
    </div>
  );
}
