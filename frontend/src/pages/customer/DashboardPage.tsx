import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  History,
  PlusCircle,
  QrCode,
  RefreshCw,
  ScanLine,
  Settings,
} from 'lucide-react';
import { ActivityDynamicsCard } from '../../components/ActivityDynamicsCard';
import { BaryaAvatar } from '../../components/BaryaMascot';
import { KabanKoCardDeck } from '../../components/KabanKoCardDeck';
import { MyQrModal } from '../../components/MyQrModal';
import { ScanQrModal } from '../../components/ScanQrModal';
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

const RANGE_PILLS = ['1W', '1M', '3M', '1Y', 'ALL'] as const;

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [recentContacts, setRecentContacts] = useState<RecentContactDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ExtractedApiError | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [balanceHidden, setBalanceHidden] = useState(false);
  const [activeRange, setActiveRange] = useState<(typeof RANGE_PILLS)[number]>('1M');
  const [myQrOpen, setMyQrOpen] = useState(false);
  const [scanQrOpen, setScanQrOpen] = useState(false);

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

  // Build crisp Acre-style lime sparkline path from recent balance snapshots.
  const sparkline = useMemo(() => {
    const txs = dashboard?.recentTransactions ?? [];
    const bal = Number(dashboard?.balance ?? 0);
    let points: number[];
    if (txs.length >= 2) {
      points = [...txs].reverse().map((t) => Number(t.balanceAfter) || 0);
    } else if (txs.length === 1) {
      const prev = Math.max(0, bal - (Number(txs[0].amount) || 0));
      points = [prev, prev * 1.02 + 10, bal * 0.96, bal];
    } else {
      points = [0, 2, 1.5, 4, 3.8, 5];
    }
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = Math.max(1, max - min);
    const w = 320;
    const h = 64;
    const coords = points.map((v, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * w;
      const y = h - 8 - ((v - min) / span) * (h - 16);
      return [x, y] as const;
    });
    const line = coords
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L${w},${h} L0,${h} Z`;
    const last = coords[coords.length - 1];
    return { line, area, last, w, h };
  }, [dashboard]);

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
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-white/90 px-3.5 text-xs font-bold text-ink shadow-xs transition-colors hover:bg-emerald-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-brand ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-busy="true" aria-label="Loading dashboard">
          <div className="h-96 animate-pulse rounded-3xl bg-[#0c2e22]/20" />
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-3xl bg-white/80" />
            <div className="h-64 animate-pulse rounded-3xl bg-white/80" />
          </div>
        </div>
      ) : null}

      {dashboard ? (
        /* Responsive Acre Desktop Workspace:
           - Desktop (lg+): crisp 2-column Bento layout (Hero+Card left | Actions+Contacts+Transactions right)
           - Mobile: seamless stacked Acre phone flow */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:items-start">
          {/* LEFT COLUMN: Acre Deep Forest Balance Hero + Sparkline + Overlapping Brushed Card Deck */}
          <div className="space-y-4">
            <section
              aria-label="Account balance overview"
              className="acre-forest-hero relative overflow-hidden rounded-[2rem] text-white shadow-xl shadow-emerald-950/20"
            >
              <span
                aria-hidden="true"
                className="hero-gloss pointer-events-none absolute inset-0"
              />
              <div className="relative z-10 p-5 pb-3 sm:p-6 sm:pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold tracking-widest text-emerald-200/85 uppercase">
                        Available Balance
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          dashboard.accountStatus === 'ACTIVE'
                            ? 'border-[#d9f970]/40 bg-[#d9f970]/15 text-[#e6fc9c]'
                            : 'border-red-300/60 bg-red-950/60 text-red-100'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            dashboard.accountStatus === 'ACTIVE' ? 'bg-[#d9f970]' : 'bg-red-400'
                          }`}
                        />
                        {dashboard.accountStatus}
                      </span>
                    </div>

                    <p className="text-3xl font-black tracking-tight text-white tabular-nums sm:text-4xl">
                      {balanceHidden ? '₱••••••' : formatPhp(dashboard.balance)}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-no-lift
                    onClick={() => setBalanceHidden((prev) => !prev)}
                    aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/8 text-emerald-100 transition-colors hover:bg-white/16 hover:text-white"
                  >
                    {balanceHidden ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Copyable PH mobile account pill + Primary CTAs */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAccount}
                    aria-label={`Copy account number ${dashboard.accountNumber}`}
                    className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 font-mono text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20 tabular-nums"
                  >
                    <span>{dashboard.accountNumber}</span>
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-[#d9f970]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3 text-emerald-200" aria-hidden="true" />
                    )}
                  </button>

                  <Link
                    to="/cash-in"
                    className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-full bg-[#d9f970] px-3.5 text-xs font-extrabold text-[#0c2e22] shadow-sm transition-all hover:bg-[#e7fc9b]"
                  >
                    <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cash In</span>
                  </Link>
                  <Link
                    to="/transfer"
                    className="inline-flex min-h-[30px] items-center justify-center gap-1 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white transition-all hover:bg-white/20"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Transfer</span>
                  </Link>
                </div>
              </div>

              {/* Acre-style Lime Sparkline Trend */}
              <div className="relative px-2">
                <svg
                  viewBox={`0 0 ${sparkline.w} ${sparkline.h}`}
                  aria-hidden="true"
                  className="h-14 w-full overflow-visible"
                >
                  <defs>
                    <linearGradient id="acreSparkFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d9f970" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#d9f970" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={sparkline.area} fill="url(#acreSparkFill)" />
                  <path
                    d={sparkline.line}
                    fill="none"
                    stroke="#d9f970"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-sparkline-draw"
                  />
                  {sparkline.last ? (
                    <circle
                      cx={sparkline.last[0]}
                      cy={sparkline.last[1]}
                      r="3.5"
                      fill="#d9f970"
                      className="animate-barya-sparkle"
                    />
                  ) : null}
                </svg>
              </div>

              {/* Acre-style Time Range Pills */}
              <div className="flex items-center justify-between gap-1 px-5 pb-4 pt-1">
                {RANGE_PILLS.map((range) => {
                  const selected = activeRange === range;
                  return (
                    <button
                      key={range}
                      type="button"
                      data-no-lift
                      onClick={() => setActiveRange(range)}
                      className={`rounded-full px-3 py-1 text-[10px] font-extrabold tracking-wide transition-all ${
                        selected
                          ? 'bg-[#d9f970] text-[#0c2e22] shadow-xs'
                          : 'text-emerald-100/70 hover:text-white'
                      }`}
                    >
                      {range}
                    </button>
                  );
                })}
              </div>

              {/* Brushed Metallic Virtual Card Deck resting over the lower fold */}
              <div className="px-4 pb-5 pt-1 sm:px-6">
                <KabanKoCardDeck
                  accountNumber={dashboard.accountNumber}
                  holderName={user?.fullName ?? 'KabanKo User'}
                  status={dashboard.accountStatus}
                />
              </div>
            </section>

            {/* Quick Action Circles (Top up / Send / My QR / Scan QR / Ledger / Settings) */}
            <nav
              aria-label="Quick banking actions"
              className="card-soft-solid grid grid-cols-3 gap-1.5 rounded-3xl p-3 sm:grid-cols-6"
            >
              <Link
                to="/cash-in"
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0c2e22] text-[#d9f970] shadow-sm transition-transform duration-200 group-hover:scale-108 dark:bg-[#d9f970] dark:text-[#0c2e22]">
                  <PlusCircle className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">Top up</span>
              </Link>

              <Link
                to="/transfer"
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-2xs ring-1 ring-border transition-transform duration-200 group-hover:scale-108">
                  <ArrowLeftRight className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">Send funds</span>
              </Link>

              <button
                type="button"
                data-no-lift
                onClick={() => setMyQrOpen(true)}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand shadow-2xs ring-1 ring-brand-border transition-transform duration-200 group-hover:scale-108">
                  <QrCode className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">My QR</span>
              </button>

              <button
                type="button"
                data-no-lift
                onClick={() => setScanQrOpen(true)}
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-2xs ring-1 ring-border transition-transform duration-200 group-hover:scale-108">
                  <ScanLine className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">Scan QR</span>
              </button>

              <Link
                to="/transactions"
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-2xs ring-1 ring-border transition-transform duration-200 group-hover:scale-108">
                  <History className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">Ledger</span>
              </Link>

              <Link
                to="/settings"
                className="group flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center transition-all hover:-translate-y-0.5"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-2xs ring-1 ring-border transition-transform duration-200 group-hover:scale-108">
                  <Settings className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold text-ink">Settings</span>
              </Link>
            </nav>
          </div>

          {/* RIGHT COLUMN: Send Again + Activity Dynamics + Recent Transactions */}
          <div className="space-y-4">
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
                      className="btn-hover-soft relative flex min-w-[66px] shrink-0 flex-col items-center gap-1 text-center"
                    >
                      <span className="relative rounded-full p-0.5 ring-2 ring-[#72cc8a]/70">
                        <UserAvatar
                          avatarId={contact.avatarId}
                          size="md"
                          alt={`${contact.fullName} avatar`}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-0 bottom-0 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#0c2e22] text-[9px] font-black text-[#d9f970] ring-2 ring-white dark:bg-[#d9f970] dark:text-[#0c2e22] dark:ring-[#151515]"
                        >
                          ✓
                        </span>
                      </span>
                      <span className="max-w-[64px] truncate text-[11px] font-bold text-ink">
                        {contact.firstName}
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            <ActivityDynamicsCard
              transactions={dashboard.recentTransactions}
              totalCashIn={dashboard.totalCashIn}
              totalReceivedIn={dashboard.totalReceivedIn}
              totalTransferredOut={dashboard.totalTransferredOut}
            />

            <section
              aria-label="Recent transactions"
              className="card-soft-solid overflow-hidden rounded-3xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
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
                <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
                  <BaryaAvatar size="lg" ring="mint" />
                  <p className="mt-3 text-sm font-bold text-ink">{COPY.emptyActivity}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Make a simulated cash-in or send a transfer to wake up your ledger.
                  </p>
                  <Link
                    to="/cash-in"
                    className="btn-kabanko-gradient mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-full px-5 text-xs font-bold transition-all"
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
        </div>
      ) : null}

      {dashboard ? (
        <MyQrModal
          open={myQrOpen}
          accountNumber={dashboard.accountNumber}
          holderName={user?.fullName ?? 'KabanKo User'}
          onClose={() => setMyQrOpen(false)}
        />
      ) : null}

      <ScanQrModal
        open={scanQrOpen}
        onClose={() => setScanQrOpen(false)}
        onScanned={(payload) => {
          setScanQrOpen(false);
          const params = new URLSearchParams({ to: payload.accountNumber });
          if (payload.amount) params.set('amount', payload.amount);
          if (payload.note) params.set('note', payload.note);
          navigate(`/transfer?${params.toString()}`);
        }}
      />
    </div>
  );
}
