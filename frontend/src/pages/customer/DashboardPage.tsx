import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  History,
  PlusCircle,
  QrCode,
  RefreshCw,
  ScanLine,
  Send,
  Settings,
} from 'lucide-react';
import { ActivityDynamicsCard } from '../../components/ActivityDynamicsCard';
import { BaryaAvatar } from '../../components/BaryaMascot';
import { KabanKoCardDeck } from '../../components/KabanKoCardDeck';
import { LimeDoodlePill, StampSticker, TornBadgeSticker } from '../../components/KabanKoStickers';
import { MyQrModal } from '../../components/MyQrModal';
import { ScanQrModal } from '../../components/ScanQrModal';
import { SplitPesoAmount } from '../../components/SplitPesoAmount';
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
  {
    label: string;
    iconBg: string;
    amountPrefix: '+' | '-' | '';
    amountClass: string;
    badgeClass: string;
  }
> = {
  CASH_IN: {
    label: 'Cash In',
    iconBg: 'bg-[#D8FF54] text-[#181818]',
    amountPrefix: '+',
    amountClass: 'text-[#181818] dark:text-[#D8FF54]',
    badgeClass: 'bg-[#D8FF54]/45 text-[#181818] border-[#181818]/15 dark:bg-[#D8FF54]/20 dark:text-[#D8FF54] dark:border-[#D8FF54]/30',
  },
  INCOMING: {
    label: 'Incoming',
    iconBg: 'bg-[#C575F8] text-[#181818]',
    amountPrefix: '+',
    amountClass: 'text-[#7e22ce] dark:text-[#C575F8]',
    badgeClass: 'bg-[#C575F8]/25 text-[#581c87] border-[#C575F8]/40 dark:text-[#e9c4ff]',
  },
  OUTGOING: {
    label: 'Outgoing',
    iconBg: 'bg-[#F44398] text-white',
    amountPrefix: '-',
    amountClass: 'text-ink',
    badgeClass: 'bg-[#F44398]/15 text-[#9d174d] border-[#F44398]/30 dark:text-[#fda4af]',
  },
  REVERSAL: {
    label: 'Reversal',
    iconBg: 'bg-[#FF9B3D] text-[#181818]',
    amountPrefix: '',
    amountClass: 'text-[#b45309] dark:text-[#FF9B3D]',
    badgeClass: 'bg-[#FF9B3D]/20 text-[#9a3412] border-[#FF9B3D]/35 dark:text-[#fdba74]',
  },
};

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

  return (
    <div className="space-y-5">
      {/* Compact Neo-Brutalist Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-full p-0.5 ring-2 ring-[#C575F8]">
            <UserAvatar
              avatarId={user?.avatarId}
              size="md"
              alt={`${user?.fullName ?? 'Customer'} profile`}
            />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight text-ink sm:text-2xl">
              Dashboard
            </h1>
            <p className="text-xs font-medium text-ink-muted">
              {user ? `Hi, ${user.firstName}!` : COPY.tagline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3.5 text-xs font-bold text-ink transition-colors hover:border-[#181818] hover:bg-[#D8FF54] hover:text-[#181818] disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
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
        <div
          className="grid grid-cols-1 gap-5 lg:grid-cols-2"
          aria-busy="true"
          aria-label="Loading dashboard"
        >
          <div className="h-[430px] animate-pulse rounded-[2rem] bg-[#F5F5F7] dark:bg-[#232323]" />
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-[2rem] bg-[#181818]/15 dark:bg-[#232323]" />
            <div className="h-64 animate-pulse rounded-[2rem] bg-[#F5F5F7] dark:bg-[#232323]" />
          </div>
        </div>
      ) : null}

      {dashboard ? (
        /* Neo-Brutalist Zine Bento Workspace */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.12fr)] lg:items-start">
          {/* LEFT COLUMN: Tilted Acid Lime Card + Split Balance + Quick Action Tiles + Lavender QR Banner */}
          <div className="space-y-4">
            <section
              aria-label="Account balance overview"
              className="neo-card relative overflow-visible rounded-[2rem] p-5 sm:p-6"
            >
              {/* Tilted Virtual Card Deck */}
              <div className="mb-6 px-1 pt-2 sm:px-2">
                <KabanKoCardDeck
                  accountNumber={dashboard.accountNumber}
                  holderName={user?.fullName ?? 'KabanKo User'}
                  status={dashboard.accountStatus}
                />
              </div>

              {/* Unobstructed Hero Balance + Torn Badge Sticker */}
              <div className="relative flex flex-wrap items-end justify-between gap-4 border-t border-border pt-5">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-black tracking-[0.14em] text-ink-muted uppercase">
                      Total Balance
                    </span>
                    <button
                      type="button"
                      data-no-lift
                      onClick={() => setBalanceHidden((prev) => !prev)}
                      aria-label={balanceHidden ? 'Show balance' : 'Hide balance'}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-[#F5F5F7] hover:text-ink dark:hover:bg-white/10"
                    >
                      {balanceHidden ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                        dashboard.accountStatus === 'ACTIVE'
                          ? 'bg-[#D8FF54] text-[#181818]'
                          : 'bg-[#F44398] text-white'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          dashboard.accountStatus === 'ACTIVE' ? 'bg-[#181818]' : 'bg-white'
                        }`}
                      />
                      {dashboard.accountStatus}
                    </span>
                  </div>

                  <p className="text-[#181818] dark:text-white">
                    <SplitPesoAmount
                      value={dashboard.balance}
                      hidden={balanceHidden}
                      className="text-4xl sm:text-[2.75rem]"
                      centsClassName="text-xl sm:text-2xl text-ink-muted"
                    />
                  </p>

                  {/* Copyable PH Mobile / Account Pill */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleCopyAccount}
                      aria-label={`Copy account number ${dashboard.accountNumber}`}
                      className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-border bg-[#F5F5F7] px-3 font-mono text-xs font-bold text-[#181818] transition-colors hover:border-[#181818] hover:bg-[#D8FF54] tabular-nums dark:bg-white/10 dark:text-white dark:hover:bg-[#D8FF54] dark:hover:text-[#181818]"
                    >
                      <span>{dashboard.accountNumber}</span>
                      {copiedAccount ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-70" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <TornBadgeSticker
                  lines={['SMALL BARYA', 'BIG', 'FREEDOM']}
                  className="hidden sm:inline-flex"
                />
              </div>

              {/* Rounded Quick Action Tiles (Top up, Send funds, My QR, Scan QR, Ledger, Settings) */}
              <nav
                aria-label="Quick banking actions"
                className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-6"
              >
                <Link
                  to="/cash-in"
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#D8FF54] text-[#181818] transition-transform duration-200 group-hover:scale-108">
                    <PlusCircle className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Top up</span>
                </Link>

                <Link
                  to="/transfer"
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#181818] text-white transition-transform duration-200 group-hover:scale-108 dark:bg-white dark:text-[#181818]">
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Send funds</span>
                </Link>

                <button
                  type="button"
                  data-no-lift
                  onClick={() => setMyQrOpen(true)}
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#C575F8] text-[#181818] transition-transform duration-200 group-hover:scale-108">
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">My QR</span>
                </button>

                <button
                  type="button"
                  data-no-lift
                  onClick={() => setScanQrOpen(true)}
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#181818] ring-1 ring-border transition-transform duration-200 group-hover:scale-108 dark:bg-white/10 dark:text-white">
                    <ScanLine className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Scan QR</span>
                </button>

                <Link
                  to="/transactions"
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#181818] ring-1 ring-border transition-transform duration-200 group-hover:scale-108 dark:bg-white/10 dark:text-white">
                    <History className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Ledger</span>
                </Link>

                <Link
                  to="/settings"
                  className="neo-tile group flex flex-col items-center gap-1.5 rounded-2xl p-2.5 text-center transition-all hover:-translate-y-0.5"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F7] text-[#181818] ring-1 ring-border transition-transform duration-200 group-hover:scale-108 dark:bg-white/10 dark:text-white">
                    <Settings className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-bold text-ink">Settings</span>
                </Link>
              </nav>
            </section>

            {/* Electric Lavender Barya QR Pay Banner */}
            <section className="relative overflow-hidden rounded-[2rem] border-2 border-[#181818]/10 bg-[#C575F8] p-4 text-[#181818] shadow-sm sm:p-5">
              <div className="flex items-center gap-3.5">
                <div className="shrink-0">
                  <BaryaAvatar size="md" ring="gold" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-black tracking-widest uppercase opacity-75">
                    Barya Says · QR Pay
                  </p>
                  <p className="text-sm font-black tracking-tight sm:text-[15px]">
                    Get paid in one quick scan — zero typing!
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setMyQrOpen(true)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#181818] px-3.5 text-xs font-extrabold text-[#D8FF54] transition-transform hover:scale-[1.02]"
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Show My QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanQrOpen(true)}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border-2 border-[#181818]/20 bg-[#FFFFFF] px-3.5 text-xs font-extrabold text-[#181818] transition-colors hover:bg-[#D8FF54]"
                    >
                      <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Scan Code</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Action Card Stack + Send Again + Dark Donut Activity + Recent Transactions */}
          <div className="space-y-4">
            {/* Signature Dribbble Action Card Stack (Charcoal container with Lime / White / Lavender cards) */}
            <section
              aria-label="Primary actions"
              className="relative overflow-hidden rounded-[2rem] bg-[#181818] p-5 text-white shadow-lg"
            >
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl leading-[1.05] font-black tracking-tight sm:text-[1.7rem]">
                    What do you want to do{' '}
                    <span className="font-serif-accent text-[#C575F8]">today?</span>
                  </h2>
                </div>
                <LimeDoodlePill label="INSTANT" className="hidden shrink-0 sm:inline-flex" />
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/cash-in"
                  className="group relative flex items-center justify-between gap-3 rounded-2xl bg-[#D8FF54] px-4 py-3.5 text-[#181818] transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#181818] text-[#D8FF54]">
                      <PlusCircle className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-black tracking-tight">Cash In</p>
                      <p className="text-xs font-semibold text-[#181818]/70">
                        Top up pesos straight into your kaban
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="h-4.5 w-4.5 shrink-0 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>

                <Link
                  to="/transfer"
                  className="group relative flex items-center justify-between gap-3 rounded-2xl bg-[#FFFFFF] px-4 py-3.5 text-[#181818] transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#181818] text-white">
                      <Send className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-black tracking-tight">Send Money</p>
                      <p className="text-xs font-semibold text-[#5C5C5C]">
                        Transfer to friends &amp; family by PH mobile
                      </p>
                    </div>
                  </div>
                  <StampSticker
                    lines={['PESO', 'MEETS', 'PEOPLE']}
                    className="hidden sm:inline-flex"
                  />
                  <ArrowRight
                    className="h-4.5 w-4.5 shrink-0 transition-transform group-hover:translate-x-0.5 sm:hidden"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </section>

            {recentContacts.length > 0 ? (
              <section
                aria-label="Recent contacts"
                className="neo-card rounded-[2rem] px-4 py-3.5 sm:px-5"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-black text-ink">Send Again</h2>
                    <p className="text-[11px] text-ink-muted">Tap a friend for instant transfer.</p>
                  </div>
                  <Link
                    to="/transfer"
                    className="rounded-full bg-[#181818] px-3 py-1 text-[11px] font-bold text-[#D8FF54] transition-colors hover:opacity-90 dark:bg-[#D8FF54] dark:text-[#181818]"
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
                      <span className="relative rounded-full p-0.5 ring-2 ring-[#C575F8]">
                        <UserAvatar
                          avatarId={contact.avatarId}
                          size="md"
                          alt={`${contact.fullName} avatar`}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute right-0 bottom-0 inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#181818] text-[9px] font-black text-[#D8FF54] ring-2 ring-white dark:bg-[#D8FF54] dark:text-[#181818] dark:ring-[#232323]"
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
              className="neo-card overflow-hidden rounded-[2rem]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5">
                <div>
                  <h2 className="text-base font-black text-ink">Recent Transactions</h2>
                  <p className="text-[11px] text-ink-muted">Latest 5 completed movements.</p>
                </div>
                <Link
                  to="/transactions"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#F5F5F7] px-3 text-[11px] font-bold text-ink transition-colors hover:bg-[#D8FF54] hover:text-[#181818] dark:bg-white/10"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {dashboard.recentTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-9 text-center">
                  <BaryaAvatar size="lg" ring="mint" />
                  <p className="mt-3 text-sm font-black text-ink">{COPY.emptyActivity}</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Make a simulated cash-in or send a transfer to wake up your ledger.
                  </p>
                  <Link
                    to="/cash-in"
                    className="btn-kabanko-gradient mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-full px-5 text-xs font-extrabold transition-all"
                  >
                    <PlusCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Add Funds</span>
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {dashboard.recentTransactions.slice(0, 5).map((tx) => {
                    const style = DIRECTION_STYLES[tx.direction] ?? DIRECTION_STYLES.CASH_IN;
                    const isOut = tx.direction === 'OUTGOING';
                    return (
                      <li
                        key={tx.referenceNumber}
                        className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-[#F5F5F7]/70 dark:hover:bg-white/5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${style.iconBg}`}
                          >
                            {isOut ? (
                              <ArrowUpRight className="h-4 w-4" />
                            ) : (
                              <ArrowDownLeft className="h-4 w-4" />
                            )}
                          </span>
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
                        </div>

                        <div className="flex items-baseline justify-between gap-2 pl-12 sm:flex-col sm:items-end sm:justify-center sm:pl-0">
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
