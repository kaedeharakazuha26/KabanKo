import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  PlusCircle,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { ActivityDynamicsCard } from '../../components/ActivityDynamicsCard';
import { BaryaAvatar } from '../../components/BaryaMascot';
import { UserAvatar } from '../../components/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { COPY } from '../../lib/copy';
import { copyToClipboard, formatManilaDateTime, formatPhp } from '../../lib/format';
import type {
  DashboardResponse,
  ExtractedApiError,
  RecentContactDto,
  TransactionDirection,
} from '../../types/api';

const DIRECTION_STYLES: Record<
  TransactionDirection,
  { label: string; badgeClass: string; amountPrefix: '+' | '-' | ''; amountClass: string }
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
  REVERSAL: {
    label: 'Reversal',
    badgeClass: 'bg-gold-soft text-amber-800 border-amber-200',
    amountPrefix: '',
    amountClass: 'text-amber-800',
  },
};

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [recentContacts, setRecentContacts] = useState<RecentContactDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<DashboardResponse>('/customer/dashboard');
      setDashboard(data);
      void api
        .get<RecentContactDto[]>('/customer/contacts/recent')
        .then((res) => {
          if (Array.isArray(res.data)) {
            setRecentContacts(res.data);
          }
        })
        .catch(() => {
          // Optional enhancement strip; dashboard remains usable.
        });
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

  const heroSlides = dashboard
    ? [
        { id: 'balance', label: 'Available Balance', value: formatPhp(dashboard.balance), pill: 'All Funds' },
        { id: 'deposits', label: 'Deposits', value: formatPhp(dashboard.totalCashIn), pill: 'Cash-Ins' },
        { id: 'received', label: 'Received', value: formatPhp(dashboard.totalReceivedIn), pill: 'Incoming' },
        { id: 'sent', label: 'Sent Out', value: formatPhp(dashboard.totalTransferredOut), pill: 'Outgoing' },
      ]
    : [];

  const activeSlide = heroSlides[cardIndex % Math.max(1, heroSlides.length)];

  const stepSlide = (delta: number) => {
    if (heroSlides.length === 0) return;
    setCardIndex((prev) => (prev + delta + heroSlides.length) % heroSlides.length);
  };

  return (
    <div className="space-y-5">
      {/* Compact Greeting Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <UserAvatar
            avatarId={user?.avatarId}
            size="md"
            alt={`${user?.fullName ?? 'Customer'} profile`}
          />
          <div>
            <h1 className="text-xl font-black tracking-tight text-ink sm:text-2xl">Dashboard</h1>
            <p className="text-xs font-medium text-ink-muted">
              {user ? `Hi, ${user.firstName}!` : COPY.tagline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/90 px-3.5 text-xs font-bold text-ink shadow-xs transition-colors hover:bg-emerald-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-brand ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      {error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-danger-border bg-danger-bg p-4 text-danger-text sm:flex-row sm:items-center sm:justify-between"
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
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-full border border-danger-border bg-white px-4 text-xs font-bold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : null}

      {loading && !dashboard ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
          <div className="h-48 animate-pulse rounded-3xl bg-[#0d1412]/15" />
          <div className="grid grid-cols-4 gap-3">
            <div className="h-20 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-20 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-20 animate-pulse rounded-2xl bg-white/80" />
            <div className="h-20 animate-pulse rounded-2xl bg-white/80" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="h-56 animate-pulse rounded-3xl bg-emerald-200/50" />
            <div className="h-56 animate-pulse rounded-3xl bg-white/80" />
          </div>
        </div>
      ) : null}

      {dashboard && activeSlide ? (
        <>
          {/* Obsidian-Emerald Hero Card with Interactive Slide Carousel (inspired by reel) */}
          <section
            aria-label="Account balance overview"
            className="hero-obsidian-gradient relative overflow-hidden rounded-[2rem] p-5 text-white shadow-xl shadow-emerald-950/20 sm:p-6"
          >
            <span
              aria-hidden="true"
              className="animate-hero-glow pointer-events-none absolute -top-14 -right-10 h-56 w-56 rounded-full bg-[#4ade80]/20 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="animate-hero-glow pointer-events-none absolute -bottom-16 left-1/4 h-44 w-44 rounded-full bg-teal-400/15 blur-3xl"
            />

            <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0 flex-1 space-y-3">
                {/* Label + Active Pill */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold tracking-widest text-emerald-200/90 uppercase">
                    {activeSlide.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${
                      dashboard.accountStatus === 'ACTIVE'
                        ? 'border-[#4ade80]/40 bg-[#4ade80]/15 text-[#bbf7d0]'
                        : 'border-red-300/60 bg-red-950/70 text-red-100'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        dashboard.accountStatus === 'ACTIVE' ? 'bg-[#4ade80]' : 'bg-red-400'
                      }`}
                    />
                    {dashboard.accountStatus}
                  </span>
                </div>

                {/* Animated Slide Value */}
                <div key={activeSlide.id} className="animate-card-swap">
                  <p className="text-3xl font-black tracking-tight text-white tabular-nums sm:text-4xl">
                    {activeSlide.value}
                  </p>
                </div>

                {/* Account Copy Chip + Carousel Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    aria-label={`Copy account number ${dashboard.accountNumber}`}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 font-mono text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 tabular-nums"
                  >
                    <span>{dashboard.accountNumber}</span>
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-[#4ade80]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3 text-emerald-200" aria-hidden="true" />
                    )}
                  </button>

                  {/* Interactive < Pill > switcher matching the reel */}
                  <div className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/8 p-0.5">
                    <button
                      type="button"
                      data-no-lift
                      onClick={() => stepSlide(-1)}
                      aria-label="Previous balance view"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-emerald-100 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <span className="min-w-[68px] px-1 text-center text-[10px] font-bold text-[#8ef5b0]">
                      {activeSlide.pill}
                    </span>
                    <button
                      type="button"
                      data-no-lift
                      onClick={() => stepSlide(1)}
                      aria-label="Next balance view"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-emerald-100 transition-colors hover:bg-white/15 hover:text-white"
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Primary Hero CTAs */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/cash-in"
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-[#4ade80] px-4 text-xs font-extrabold text-[#0b1f16] shadow-sm transition-all hover:bg-[#6ee7a0]"
                  >
                    <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cash In</span>
                  </Link>
                  <Link
                    to="/transfer"
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-xs font-bold text-white backdrop-blur-xs transition-all hover:bg-white/20"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Transfer</span>
                  </Link>
                </div>
              </div>

              {/* Right Vault Medallion with Floating Gold Peso Coins (matches reel's visual accent) */}
              <div className="hidden shrink-0 items-center justify-center md:flex">
                <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-white/8 ring-1 ring-[#4ade80]/30 backdrop-blur-xs lg:h-32 lg:w-32">
                  <span
                    aria-hidden="true"
                    className="animate-barya-orbit pointer-events-none absolute -inset-2 rounded-full border border-dashed border-[#4ade80]/40"
                  />
                  <span
                    aria-hidden="true"
                    className="animate-float-coin absolute -top-2 -right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-xs font-black text-amber-950 shadow-md ring-2 ring-[#0d1412]"
                  >
                    ₱
                  </span>
                  <span
                    aria-hidden="true"
                    className="animate-barya-sparkle-delayed absolute -bottom-1 -left-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#4ade80] text-[10px] font-black text-[#0d1412] shadow-sm"
                  >
                    ✦
                  </span>
                  <BaryaAvatar size="lg" ring="glass" alt="Barya guarding your peso vault" />
                </div>
              </div>
            </div>
          </section>

          {/* Circular Quick Actions Row (matches reel's Split Bill circular buttons) */}
          <nav
            aria-label="Quick banking actions"
            className="grid grid-cols-4 gap-2.5 sm:gap-3"
          >
            <Link
              to="/cash-in"
              className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#22c55e] text-[#071a11] shadow-md shadow-emerald-500/25 transition-transform duration-200 group-hover:scale-108">
                <PlusCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-ink">Top up</span>
            </Link>

            <Link
              to="/transfer"
              className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#0d1412] text-white shadow-sm transition-transform duration-200 group-hover:scale-108 dark:bg-emerald-900/70 dark:text-[#8ef5b0] dark:ring-1 dark:ring-emerald-400/25">
                <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-ink">Send funds</span>
            </Link>

            <Link
              to="/transactions"
              className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#0d1412] text-white shadow-sm transition-transform duration-200 group-hover:scale-108 dark:bg-emerald-900/70 dark:text-[#8ef5b0] dark:ring-1 dark:ring-emerald-400/25">
                <History className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-ink">Ledger</span>
            </Link>

            <Link
              to="/settings"
              className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
            >
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#0d1412] text-white shadow-sm transition-transform duration-200 group-hover:scale-108 dark:bg-emerald-900/70 dark:text-[#8ef5b0] dark:ring-1 dark:ring-emerald-400/25">
                <Settings className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold text-ink">Settings</span>
            </Link>
          </nav>

          {/* Send Again — Circular Friends & Family Strip (matches reel's Your Friends strip) */}
          {recentContacts.length > 0 ? (
            <section aria-label="Recent contacts" className="card-soft-solid rounded-3xl px-4 py-3.5 sm:px-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-ink">Send Again</h2>
                  <p className="text-[11px] text-ink-muted">Tap a friend for instant transfer.</p>
                </div>
                <Link
                  to="/transfer"
                  className="rounded-full bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand transition-colors hover:bg-emerald-100"
                >
                  New transfer
                </Link>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1">
                {recentContacts.map((contact) => (
                  <Link
                    key={contact.accountNumber}
                    to={`/transfer?to=${encodeURIComponent(contact.accountNumber)}`}
                    title={`Send to ${contact.fullName} (${contact.accountNumber})`}
                    className="btn-hover-soft relative flex min-w-[68px] shrink-0 flex-col items-center gap-1 text-center"
                  >
                    <span className="relative rounded-full p-0.5 ring-2 ring-[#4ade80]/70">
                      <UserAvatar avatarId={contact.avatarId} size="md" alt={`${contact.fullName} avatar`} />
                      <span
                        aria-hidden="true"
                        className="absolute right-0 bottom-0 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#22c55e] text-[9px] font-black text-white ring-2 ring-white dark:ring-[#0e241e]"
                      >
                        ✓
                      </span>
                    </span>
                    <span className="max-w-[66px] truncate text-[11px] font-bold text-ink">
                      {contact.firstName}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* Main 2-column grid on desktop: Mint Activity Dynamics + Recent Transactions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.25fr)]">
            <ActivityDynamicsCard
              transactions={dashboard.recentTransactions}
              totalCashIn={dashboard.totalCashIn}
              totalReceivedIn={dashboard.totalReceivedIn}
              totalTransferredOut={dashboard.totalTransferredOut}
            />

            {/* Recent Transactions */}
            <section
              aria-label="Recent transactions"
              className="card-soft-solid overflow-hidden rounded-3xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-emerald-100 px-4 py-3.5 sm:px-5">
                <div>
                  <h2 className="text-base font-extrabold text-ink">Recent Transactions</h2>
                  <p className="text-[11px] text-ink-muted">Latest 5 completed movements.</p>
                </div>
                <Link
                  to="/transactions"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-brand-soft px-3 text-[11px] font-bold text-brand transition-colors hover:bg-emerald-100"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {dashboard.recentTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                  <BaryaAvatar size="lg" ring="mint" />
                  <p className="mt-3 text-sm font-bold text-ink">{COPY.emptyActivity}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Make a simulated cash-in or send a transfer to wake up your ledger.
                  </p>
                  <Link
                    to="/cash-in"
                    className="btn-kabanko-gradient mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-full px-5 text-xs font-bold text-white transition-all"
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
                        className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-emerald-50/35 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badgeClass}`}
                            >
                              {style.label}
                            </span>
                            <span className="font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                              {tx.referenceNumber}
                            </span>
                          </div>

                          <p className="truncate text-sm font-bold text-ink">
                            {tx.counterpartyName}
                            {tx.counterpartyAccountNumber ? (
                              <span className="ml-1.5 font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                                {tx.counterpartyAccountNumber}
                              </span>
                            ) : null}
                          </p>

                          <p className="text-[11px] text-ink-muted">
                            {formatManilaDateTime(tx.createdAt)}
                          </p>
                        </div>

                        <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:items-end sm:justify-center">
                          <p className={`text-sm font-black tabular-nums ${style.amountClass}`}>
                            {style.amountPrefix}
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
          </div>
        </>
      ) : null}
    </div>
  );
}
