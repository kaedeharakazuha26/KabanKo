import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  PlusCircle,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { copyToClipboard, formatManilaDateTime, formatPhp } from '../../lib/format';
import type {
  DashboardResponse,
  ExtractedApiError,
  TransactionDirection,
} from '../../types/api';

const DIRECTION_STYLES: Record<
  TransactionDirection,
  { label: string; badgeClass: string; amountPrefix: '+' | '-'; amountClass: string }
> = {
  CASH_IN: {
    label: 'Cash In',
    badgeClass: 'bg-brand-soft text-brand border-brand-border',
    amountPrefix: '+',
    amountClass: 'text-brand',
  },
  INCOMING: {
    label: 'Incoming',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    amountPrefix: '+',
    amountClass: 'text-brand',
  },
  OUTGOING: {
    label: 'Outgoing',
    badgeClass: 'bg-slate-100 text-ink-secondary border-border',
    amountPrefix: '-',
    amountClass: 'text-ink',
  },
};

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<DashboardResponse>('/customer/dashboard');
      setDashboard(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleCopyAccount = async () => {
    if (!dashboard?.accountNumber) return;
    const copied = await copyToClipboard(dashboard.accountNumber);
    if (copied) {
      setCopiedAccount(true);
      showToast('Account number copied.', undefined, 'info');
      window.setTimeout(() => setCopiedAccount(false), 1800);
    } else {
      showToast('Could not copy account number.', 'Select it manually instead.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {user ? `Welcome back, ${user.firstName}.` : COPY.tagline}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border-control bg-surface-card px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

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
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {loading && !dashboard ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
          <div className="h-52 animate-pulse rounded-2xl bg-emerald-900/20" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface-card" />
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface-card" />
            <div className="h-28 animate-pulse rounded-xl border border-border bg-surface-card" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface-card" />
        </div>
      ) : null}

      {dashboard ? (
        <>
          {/* Hero Balance Card */}
          <section
            aria-label="Account balance overview"
            className="rounded-2xl bg-brand p-6 text-white shadow-sm sm:p-8"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold tracking-wider text-emerald-100 uppercase">
                    Available Balance
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                      dashboard.accountStatus === 'ACTIVE'
                        ? 'border-emerald-300/60 bg-brand-deep text-emerald-100'
                        : 'border-red-300/70 bg-red-950/70 text-red-100'
                    }`}
                  >
                    {dashboard.accountStatus}
                  </span>
                </div>

                <p className="text-4xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
                  {formatPhp(dashboard.balance)}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-emerald-100">Account No.</span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    aria-label={`Copy account number ${dashboard.accountNumber}`}
                    className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-emerald-500/70 bg-brand-deep px-3 font-mono text-sm font-semibold text-white tabular-nums transition-colors hover:bg-emerald-900"
                  >
                    <span>{dashboard.accountNumber}</span>
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-accent-bright" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/cash-in"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-bold text-brand transition-colors hover:bg-emerald-50 sm:flex-none"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Cash In</span>
                </Link>
                <Link
                  to="/transfer"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-300/70 bg-brand-deep px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-900 sm:flex-none"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  <span>Transfer</span>
                </Link>
              </div>
            </div>
          </section>

          {/* KPI Summary Cards */}
          <section
            aria-label="Account totals"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="rounded-xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Cash In
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                  <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-ink tabular-nums">
                {formatPhp(dashboard.totalCashIn)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Transferred Out
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-ink-secondary">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-ink tabular-nums">
                {formatPhp(dashboard.totalTransferredOut)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Received In
                </span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-brand">
                  <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-ink tabular-nums">
                {formatPhp(dashboard.totalReceivedIn)}
              </p>
            </div>
          </section>

          {/* Recent Transactions */}
          <section
            aria-label="Recent transactions"
            className="rounded-2xl border border-border bg-surface-card shadow-xs"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-ink">Recent Transactions</h2>
                <p className="text-xs text-ink-muted">Latest 5 completed movements in your kaban.</p>
              </div>
              <Link
                to="/transactions"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft"
              >
                <span>View all</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {dashboard.recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-muted">
                  <Wallet className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-semibold text-ink">{COPY.emptyActivity}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Make a simulated cash-in or send a transfer to wake up your ledger.
                </p>
                <Link
                  to="/cash-in"
                  className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Add Funds</span>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {dashboard.recentTransactions.slice(0, 5).map((tx) => {
                  const style = DIRECTION_STYLES[tx.direction] ?? DIRECTION_STYLES.CASH_IN;
                  return (
                    <li
                      key={tx.referenceNumber}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
                          >
                            {style.label}
                          </span>
                          <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
                            {tx.referenceNumber}
                          </span>
                        </div>

                        <p className="truncate text-sm font-semibold text-ink">
                          {tx.counterpartyName}
                          {tx.counterpartyAccountNumber ? (
                            <span className="ml-2 font-mono text-xs font-medium text-ink-muted tabular-nums">
                              {tx.counterpartyAccountNumber}
                            </span>
                          ) : null}
                        </p>

                        <p className="text-xs text-ink-muted">
                          {formatManilaDateTime(tx.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                        <p className={`text-base font-extrabold tabular-nums ${style.amountClass}`}>
                          {style.amountPrefix}
                          {formatPhp(tx.amount)}
                        </p>
                        <p className="text-xs text-ink-muted tabular-nums">
                          Bal: {formatPhp(tx.balanceAfter)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
