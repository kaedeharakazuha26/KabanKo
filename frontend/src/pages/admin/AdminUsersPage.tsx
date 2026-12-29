import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { formatManilaDateTime, formatPhp } from '../../lib/format';
import type {
  AccountStatus,
  AdminUserDetailDto,
  AdminUserStatusFilter,
  AdminUserSummaryDto,
  ExtractedApiError,
  PagedResponse,
} from '../../types/api';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 200;

const STATUS_TABS: { value: AdminUserStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DISABLED', label: 'Disabled' },
];

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-disabled') !== 'true' &&
      !element.closest('[aria-hidden="true"]'),
  );
}

function StatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
        status === 'ACTIVE'
          ? 'border-brand-border bg-brand-soft text-brand'
          : 'border-danger-border bg-danger-bg text-danger-text'
      }`}
    >
      {status}
    </span>
  );
}

interface UserDetailModalProps {
  open: boolean;
  userId: number | null;
  detail: AdminUserDetailDto | null;
  loading: boolean;
  error: ExtractedApiError | null;
  onRetry: () => void;
  onClose: () => void;
}

function UserDetailModal({
  open,
  userId,
  detail,
  loading,
  error,
  onRetry,
  onClose,
}: UserDetailModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (!(active instanceof HTMLElement) || !dialogRef.current.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open || userId === null) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="animate-modal-enter relative z-10 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-emerald-200/80 bg-surface-card shadow-2xl"
      >
        {/* Header */}
        <div
          data-surface="dark"
          className="hero-admin-gradient flex items-start justify-between gap-4 border-b border-emerald-700/40 px-6 py-4 text-white"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id={titleId} className="truncate text-lg font-bold">
                {detail ? detail.fullName : 'Customer Inspection'}
              </h2>
              {detail ? <StatusBadge status={detail.status} /> : null}
            </div>
            {detail ? (
              <p className="mt-0.5 text-xs text-slate-300">@{detail.username}</p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-300">Loading customer profile...</p>
            )}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close user details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-muted">
              <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
              <span>Loading customer records...</span>
            </div>
          ) : error ? (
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
                onClick={onRetry}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-xs font-semibold text-danger-text hover:bg-red-50"
              >
                Try again
              </button>
            </div>
          ) : detail ? (
            <>
              <dl className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Account Number</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
                    {detail.accountNumber ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Current Balance</dt>
                  <dd className="mt-1 text-base font-extrabold text-brand tabular-nums">
                    {detail.balance !== null && detail.balance !== undefined
                      ? formatPhp(detail.balance)
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-ink-muted">Member Since</dt>
                  <dd className="mt-1 text-xs font-semibold text-ink-secondary">
                    {formatManilaDateTime(detail.createdAt)}
                  </dd>
                </div>
              </dl>

              <p className="flex items-center gap-2 rounded-lg border border-brand-border bg-brand-soft px-3 py-2 text-xs font-medium text-brand">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Credentials and hashes are strictly hidden from administrators.</span>
              </p>

              {/* Recent Transactions */}
              <section aria-label="Recent transactions" className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Recent Transactions</h3>
                {detail.recentTransactions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-surface px-4 py-6 text-center text-xs text-ink-muted">
                    No transactions recorded for this customer yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border bg-surface-card">
                    {detail.recentTransactions.map((tx) => {
                      const isPositive = tx.direction === 'CASH_IN' || tx.direction === 'INCOMING';
                      return (
                        <li
                          key={`${tx.referenceNumber}-${tx.direction}`}
                          className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                                {tx.referenceNumber}
                              </span>
                              <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-secondary">
                                {tx.direction.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs font-medium text-ink-secondary">
                              {tx.counterpartyName}
                            </p>
                            {tx.note ? (
                              <p className="mt-0.5 text-xs text-ink-muted">{tx.note}</p>
                            ) : null}
                            <p className="mt-0.5 text-[11px] text-ink-muted">
                              {formatManilaDateTime(tx.createdAt)}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p
                              className={`text-sm font-bold tabular-nums ${
                                isPositive ? 'text-brand' : 'text-ink'
                              }`}
                            >
                              {isPositive ? '+' : '-'}
                              {formatPhp(tx.amount)}
                            </p>
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              Bal: {formatPhp(tx.balanceAfter)}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Recent Security Logs */}
              <section aria-label="Recent security logs" className="space-y-3">
                <h3 className="text-sm font-bold text-ink">Recent Security Logs</h3>
                {detail.recentSecurityLogs.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border bg-surface px-4 py-6 text-center text-xs text-ink-muted">
                    No security events recorded for this customer yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border bg-surface-card">
                    {detail.recentSecurityLogs.map((log) => (
                      <li key={log.id} className="space-y-1 px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-ink-secondary">
                            {log.eventType}
                          </span>
                          <span className="text-[11px] text-ink-muted">
                            {formatManilaDateTime(log.createdAt)}
                          </span>
                        </div>
                        {log.details ? (
                          <p className="text-xs text-ink-secondary">{log.details}</p>
                        ) : null}
                        {log.ipAddress ? (
                          <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {log.ipAddress}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function AdminUsersPage() {
  const { showToast } = useToast();
  const searchInputId = useId();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AdminUserStatusFilter>('ALL');
  const [page, setPage] = useState(0);
  const [loadedData, setLoadedData] = useState<{
    status: AdminUserStatusFilter;
    response: PagedResponse<AdminUserSummaryDto>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);

  const [inspectUserId, setInspectUserId] = useState<number | null>(null);
  const [inspectDetail, setInspectDetail] = useState<AdminUserDetailDto | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState<ExtractedApiError | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<AdminUserSummaryDto | null>(null);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const listRequestIdRef = useRef(0);
  const inspectRequestIdRef = useRef(0);

  // Debounce free-text search while keeping initial mount free of duplicate requests.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === appliedSearch) return;
    const timer = window.setTimeout(() => {
      setPage(0);
      setAppliedSearch(trimmed);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput, appliedSearch]);

  const loadUsers = useCallback(
    async (search: string, status: AdminUserStatusFilter, nextPage: number) => {
      const requestId = listRequestIdRef.current + 1;
      listRequestIdRef.current = requestId;
      setLoading(true);
      setError(null);

      try {
        const response = await api.get<PagedResponse<AdminUserSummaryDto>>('/admin/users', {
          params: {
            search,
            status,
            page: nextPage,
            size: PAGE_SIZE,
          },
        });
        if (listRequestIdRef.current === requestId) {
          setLoadedData({ status, response: response.data });
        }
      } catch (err) {
        if (listRequestIdRef.current === requestId) {
          setLoadedData(null);
          setError(extractApiError(err));
        }
      } finally {
        if (listRequestIdRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    void loadUsers(appliedSearch, statusFilter, page);
  }, [appliedSearch, statusFilter, page, loadUsers]);

  const loadUserDetail = useCallback(async (userId: number) => {
    const requestId = inspectRequestIdRef.current + 1;
    inspectRequestIdRef.current = requestId;
    setInspectLoading(true);
    setInspectError(null);
    setInspectDetail(null);

    try {
      const response = await api.get<AdminUserDetailDto>(`/admin/users/${userId}`);
      if (inspectRequestIdRef.current === requestId) {
        setInspectDetail(response.data);
      }
    } catch (err) {
      if (inspectRequestIdRef.current === requestId) {
        setInspectError(extractApiError(err));
      }
    } finally {
      if (inspectRequestIdRef.current === requestId) {
        setInspectLoading(false);
      }
    }
  }, []);

  const handleInspect = (userId: number) => {
    setInspectUserId(userId);
    void loadUserDetail(userId);
  };

  const handleCloseInspect = () => {
    inspectRequestIdRef.current += 1;
    setInspectUserId(null);
    setInspectDetail(null);
    setInspectError(null);
    setInspectLoading(false);
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setPage(0);
    if (trimmed === appliedSearch) {
      void loadUsers(trimmed, statusFilter, 0);
    } else {
      setAppliedSearch(trimmed);
    }
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setPage(0);
    setAppliedSearch('');
  };

  const handleStatusTabChange = (nextStatus: AdminUserStatusFilter) => {
    if (nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
    setPage(0);
    setLoading(true);
    setLoadedData(null);
    setError(null);
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmTarget) return;
    const nextStatus: AccountStatus = confirmTarget.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    setTogglingStatus(true);

    try {
      const response = await api.patch<AdminUserSummaryDto>(
        `/admin/users/${confirmTarget.id}/status`,
        { status: nextStatus },
      );
      showToast(
        `${response.data.fullName} is now ${response.data.status}.`,
        nextStatus === 'DISABLED'
          ? 'Active sessions revoked immediately.'
          : 'Customer vault access restored.',
        'success',
      );
      setConfirmTarget(null);
      await loadUsers(appliedSearch, statusFilter, page);
    } catch (err) {
      const apiError = extractApiError(err);
      showToast(apiError.message, apiError.wittyMessage, 'error');
    } finally {
      setTogglingStatus(false);
    }
  };

  const data = loadedData && loadedData.status === statusFilter ? loadedData.response : null;
  const users = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;

  const isDeactivating = confirmTarget?.status === 'ACTIVE';

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Users</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Search customer accounts, inspect activity, and control access.
        </p>
      </header>

      {/* Search & Filter Toolbar */}
      <div className="card-soft-solid flex flex-col gap-3 rounded-3xl p-4 shadow-xs lg:flex-row lg:items-end lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full lg:max-w-md">
          <label
            htmlFor={searchInputId}
            className="mb-1.5 block text-xs font-semibold tracking-wide text-ink-secondary uppercase"
          >
            Search users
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
              placeholder="Username, name, or KBK account..."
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
          aria-label="Filter users by status"
          className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-1"
        >
          {STATUS_TABS.map((tab) => {
            const isSelected = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleStatusTabChange(tab.value)}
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
            onClick={() => void loadUsers(appliedSearch, statusFilter, page)}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {error && !data ? null : (
        <section className="card-soft-solid overflow-hidden rounded-3xl">
          {loading ? (
            <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading users">
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-12 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-muted">
                <Users className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-ink">No customers found.</p>
              <p className="mt-1 text-xs text-ink-muted">
                Try adjusting your search term or switching status tabs.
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
                        Customer
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Account Number
                      </th>
                      <th scope="col" className="px-4 py-3.5 text-right">
                        Balance
                      </th>
                      <th scope="col" className="px-4 py-3.5">
                        Status
                      </th>
                      <th scope="col" className="px-5 py-3.5 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {users.map((customer) => {
                      const active = customer.status === 'ACTIVE';
                      return (
                        <tr key={customer.id} className="hover:bg-slate-50/80">
                          <td className="px-5 py-4 align-middle">
                            <p className="font-semibold text-ink">{customer.fullName}</p>
                            <p className="text-xs text-ink-muted">@{customer.username}</p>
                          </td>
                          <td className="px-4 py-4 align-middle font-mono text-xs font-semibold whitespace-nowrap text-ink-secondary tabular-nums">
                            {customer.accountNumber ?? '—'}
                          </td>
                          <td className="px-4 py-4 text-right align-middle font-bold whitespace-nowrap text-ink tabular-nums">
                            {customer.balance !== null && customer.balance !== undefined
                              ? formatPhp(customer.balance)
                              : '—'}
                          </td>
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <StatusBadge status={customer.status} />
                          </td>
                          <td className="px-5 py-4 text-right align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleInspect(customer.id)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border-control bg-white px-3 text-xs font-semibold text-ink transition-colors hover:bg-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Inspect</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmTarget(customer)}
                                className={`inline-flex min-h-[36px] items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                  active
                                    ? 'border-danger-border bg-danger-bg text-danger-text hover:bg-red-100'
                                    : 'border-brand-border bg-brand-soft text-brand hover:bg-emerald-100'
                                }`}
                              >
                                {active ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <ul className="divide-y divide-border md:hidden">
                {users.map((customer) => {
                  const active = customer.status === 'ACTIVE';
                  return (
                    <li key={customer.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {customer.fullName}
                          </p>
                          <p className="text-xs text-ink-muted">@{customer.username}</p>
                        </div>
                        <StatusBadge status={customer.status} />
                      </div>

                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-mono font-semibold text-ink-secondary tabular-nums">
                          {customer.accountNumber ?? '—'}
                        </span>
                        <span className="text-sm font-bold text-ink tabular-nums">
                          {customer.balance !== null && customer.balance !== undefined
                            ? formatPhp(customer.balance)
                            : '—'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleInspect(customer.id)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-border-control bg-white px-3 text-xs font-semibold text-ink hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(customer)}
                          className={`inline-flex min-h-[40px] items-center justify-center rounded-lg border px-3 text-xs font-semibold ${
                            active
                              ? 'border-danger-border bg-danger-bg text-danger-text hover:bg-red-100'
                              : 'border-brand-border bg-brand-soft text-brand hover:bg-emerald-100'
                          }`}
                        >
                          {active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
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
                {data.totalElements === 1 ? 'customer' : 'customers'}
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

      {/* User Detail Inspection Modal */}
      <UserDetailModal
        open={inspectUserId !== null}
        userId={inspectUserId}
        detail={inspectDetail}
        loading={inspectLoading}
        error={inspectError}
        onRetry={() => {
          if (inspectUserId !== null) {
            void loadUserDetail(inspectUserId);
          }
        }}
        onClose={handleCloseInspect}
      />

      {/* Status Toggle Confirmation Modal */}
      <ConfirmModal
        open={confirmTarget !== null}
        title={
          confirmTarget
            ? `${isDeactivating ? 'Deactivate' : 'Activate'} ${confirmTarget.fullName}?`
            : 'Update customer status'
        }
        description={
          confirmTarget
            ? isDeactivating
              ? `Deactivating @${confirmTarget.username} (${confirmTarget.accountNumber ?? 'no account'}) immediately revokes all active sessions and blocks logins, cash-ins, and transfers.`
              : `Activating @${confirmTarget.username} (${confirmTarget.accountNumber ?? 'no account'}) restores login access and allows cash-ins and transfers again.`
            : ''
        }
        wittyNote={
          isDeactivating
            ? "Locking the vault door — they won't be able to spend a single peso."
            : 'Vault access restored. May their balance behave.'
        }
        confirmLabel={isDeactivating ? 'Deactivate' : 'Activate'}
        variant={isDeactivating ? 'danger' : 'primary'}
        loading={togglingStatus}
        onConfirm={() => void handleConfirmToggleStatus()}
        onCancel={() => {
          if (!togglingStatus) {
            setConfirmTarget(null);
          }
        }}
      />
    </div>
  );
}
