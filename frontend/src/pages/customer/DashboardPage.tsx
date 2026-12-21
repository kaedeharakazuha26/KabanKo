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
  History,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { BaryaAvatar, BaryaRunner } from '../../components/BaryaMascot';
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
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    amountPrefix: '+',
    amountClass: 'text-teal-700',
  },
  OUTGOING: {
    label: 'Outgoing',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/85 px-3 py-0.5 text-[10px] font-extrabold tracking-widest text-brand uppercase shadow-xs">
            Your peso corner
          </span>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-ink sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-ink-muted">
            {user ? `Welcome back, ${user.firstName}!` : COPY.tagline}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-emerald-200 bg-white/90 px-4 text-sm font-bold text-ink shadow-xs transition-colors hover:bg-emerald-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 text-brand ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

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
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {loading && !dashboard ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
          <div className="h-52 animate-pulse rounded-3xl bg-emerald-900/15" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="h-18 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-18 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-18 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-18 animate-pulse rounded-2xl bg-white/80" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-28 animate-pulse rounded-3xl bg-white/80" />
            <div className="h-28 animate-pulse rounded-3xl bg-white/80" />
            <div className="h-28 animate-pulse rounded-3xl bg-white/80" />
          </div>
        </div>
      ) : null}

      {dashboard ? (
        <>
          {/* Hero Balance Card with glowing Barya medallion */}
          <section
            aria-label="Account balance overview"
            className="hero-kabanko-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-emerald-900/15 sm:p-8"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 h-56 w-56 rounded-full bg-amber-300/20 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-emerald-300/20 blur-3xl"
            />

            <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-bold tracking-widest text-emerald-100 uppercase">
                    Available Balance
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                      dashboard.accountStatus === 'ACTIVE'
                        ? 'border-emerald-200/50 bg-white/15 text-emerald-50'
                        : 'border-red-300/70 bg-red-950/70 text-red-100'
                    }`}
                  >
                    {dashboard.accountStatus}
                  </span>
                </div>

                <p className="text-4xl font-black tracking-tight text-white tabular-nums sm:text-5xl">
                  {formatPhp(dashboard.balance)}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-emerald-100">Account No.</span>
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    aria-label={`Copy account number ${dashboard.accountNumber}`}
                    className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-white/25 bg-white/12 px-3.5 font-mono text-xs font-bold text-white backdrop-blur-xs transition-colors hover:bg-white/22 sm:text-sm tabular-nums"
                  >
                    <span>{dashboard.accountNumber}</span>
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-accent-bright" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-emerald-100" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    to="/cash-in"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-brand shadow-sm transition-all hover:bg-emerald-50"
                  >
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Cash In</span>
                  </Link>
                  <Link
                    to="/transfer"
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-white/30 bg-white/12 px-5 text-sm font-bold text-white backdrop-blur-xs transition-all hover:bg-white/22"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    <span>Transfer</span>
                  </Link>
                </div>
              </div>

              <div className="hidden shrink-0 items-center justify-center md:flex">
                <div className="relative flex h-32 w-32 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/25 backdrop-blur-xs lg:h-36 lg:w-36">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full border border-dashed border-amber-200/45"
                  />
                  <BaryaAvatar size="xl" ring="glass" alt="Barya guarding your peso vault" />
                </div>
              </div>
            </div>
          </section>

          {/* Quick Actions Pill Strip (inspired by MochiBot action bar) */}
          <nav aria-label="Quick banking actions" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link
              to="/cash-in"
              className="card-soft flex items-center gap-3 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-emerald-300"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-brand">
                <PlusCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">Top up</p>
                <p className="truncate text-[11px] text-ink-muted">Add mock ₱</p>
              </div>
            </Link>

            <Link
              to="/transfer"
              className="card-soft flex items-center gap-3 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-teal-300"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
                <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">Send funds</p>
                <p className="truncate text-[11px] text-ink-muted">Lookup & pay</p>
              </div>
            </Link>

            <Link
              to="/transactions"
              className="card-soft flex items-center gap-3 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-emerald-300"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                <History className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">Ledger</p>
                <p className="truncate text-[11px] text-ink-muted">Full history</p>
              </div>
            </Link>

            <Link
              to="/security"
              className="card-soft flex items-center gap-3 rounded-2xl p-3.5 transition-all hover:-translate-y-0.5 hover:border-amber-300"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-amber-800">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">Security</p>
                <p className="truncate text-[11px] text-ink-muted">Logs & lock</p>
              </div>
            </Link>
          </nav>

          {/* Subtle live running mascot patrol strip */}
          <div className="card-soft rounded-2xl px-4 py-2">
            <BaryaRunner size="xs" label="Barya is patrolling your kaban" />
          </div>

          {/* KPI Summary Cards */}
          <section
            aria-label="Account totals"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="card-soft-solid rounded-3xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Total Cash In
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <ArrowDownLeft className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-brand tabular-nums">
                {formatPhp(dashboard.totalCashIn)}
              </p>
            </div>

            <div className="card-soft-solid rounded-3xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Total Transferred Out
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
                  <ArrowUpRight className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-ink tabular-nums">
                {formatPhp(dashboard.totalTransferredOut)}
              </p>
            </div>

            <div className="card-soft-solid rounded-3xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                  Total Received In
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                  <ArrowDownRight className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-teal-800 tabular-nums">
                {formatPhp(dashboard.totalReceivedIn)}
              </p>
            </div>
          </section>

          {/* Recent Transactions */}
          <section
            aria-label="Recent transactions"
            className="card-soft-solid overflow-hidden rounded-3xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-ink">Recent Transactions</h2>
                <p className="text-xs text-ink-muted">Latest 5 completed movements in your kaban.</p>
              </div>
              <Link
                to="/transactions"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-brand-soft px-3.5 text-xs font-bold text-brand transition-colors hover:bg-emerald-100"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {dashboard.recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <BaryaAvatar size="lg" ring="mint" />
                <p className="mt-4 text-sm font-bold text-ink">{COPY.emptyActivity}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Make a simulated cash-in or send a transfer to wake up your ledger.
                </p>
                <Link
                  to="/cash-in"
                  className="btn-kabanko-gradient mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-sm font-bold text-white transition-all"
                >
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Add Funds</span>
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-emerald-100/80">
                {dashboard.recentTransactions.slice(0, 5).map((tx) => {
                  const style = DIRECTION_STYLES[tx.direction] ?? DIRECTION_STYLES.CASH_IN;
                  return (
                    <li
                      key={tx.referenceNumber}
                      className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-emerald-50/35 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${style.badgeClass}`}
                          >
                            {style.label}
                          </span>
                          <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
                            {tx.referenceNumber}
                          </span>
                        </div>

                        <p className="truncate text-sm font-bold text-ink">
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
                        <p className={`text-base font-black tabular-nums ${style.amountClass}`}>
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
