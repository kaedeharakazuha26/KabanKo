import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  Check,
  Copy,
  History,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { BaryaSaysCard } from './BaryaMascot';
import { UserAvatar } from './UserAvatar';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COPY } from '../lib/copy';
import { copyToClipboard } from '../lib/format';
import { APP_VERSION_LABEL } from '../lib/version';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/cash-in', label: 'Cash In', icon: PlusCircle },
  { to: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
  { to: '/transactions', label: 'Transactions', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [copiedAccount, setCopiedAccount] = useState(false);

  const handleLogout = async () => {
    const res = await logout();
    showToast(res.message, res.wittyMessage, 'info');
    navigate('/login', { replace: true });
  };

  const handleCopyAccountNumber = async () => {
    if (!user?.accountNumber) return;
    const copied = await copyToClipboard(user.accountNumber);
    if (copied) {
      setCopiedAccount(true);
      showToast('Account number copied.', undefined, 'info');
      window.setTimeout(() => setCopiedAccount(false), 1800);
    } else {
      showToast('Could not copy account number.', 'Select it manually instead.', 'error');
    }
  };

  return (
    <div className="bg-kabanko-mesh min-h-screen text-ink md:flex">
      {/* Desktop Frosted Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-68 md:shrink-0 md:flex-col md:border-r md:border-emerald-200/60 md:bg-white/80 md:backdrop-blur-md">
        <div className="px-5 pt-5 pb-4">
          <Logo showTagline size="sm" />
        </div>

        <div className="px-4 pb-3">
          <BaryaSaysCard message={COPY.baryaCustomerSays} />
        </div>

        <nav aria-label="Customer navigation" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-2xl px-4 text-sm transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-100/90 to-teal-50/90 font-bold text-brand shadow-xs ring-1 ring-emerald-200/70'
                    : 'font-medium text-ink-secondary hover:bg-emerald-50/70 hover:text-ink'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-3 border-t border-emerald-100/90 p-4">
          {user?.accountNumber ? (
            <div className="rounded-2xl border border-emerald-200/75 bg-gradient-to-br from-emerald-50/80 via-white to-amber-50/60 p-3">
              <p className="text-[10px] font-extrabold tracking-wider text-brand uppercase">
                Share your kaban
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                Share your PH mobile number to receive transfers.
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-white px-2.5 py-1.5">
                <span className="truncate font-mono text-xs font-bold text-ink tabular-nums">
                  {user.accountNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyAccountNumber}
                  aria-label="Copy sidebar account number"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-brand transition-colors hover:bg-emerald-50"
                >
                  {copiedAccount ? (
                    <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar avatarId={user?.avatarId} size="sm" alt={`${user?.fullName ?? 'Customer'} profile picture`} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{user?.fullName ?? 'Customer'}</p>
                <p className="text-[11px] font-medium text-ink-muted">
                  simulation &middot;{' '}
                  <span className="font-mono font-semibold text-brand tabular-nums">
                    {APP_VERSION_LABEL}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <ThemeToggle compact />
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-ink-secondary transition-colors hover:bg-emerald-50 hover:text-brand"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-emerald-200/60 bg-white/85 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-brand tabular-nums">
              {APP_VERSION_LABEL}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-emerald-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="animate-page-enter mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 sm:px-6 md:px-7 md:py-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Floating Pill Bottom Navigation Dock (exact reel colors: #ecece9 / #0c3b1f / #a4e3b1) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-3 bottom-3 z-30 rounded-full border border-[#e6e6e2] bg-[#ecece9]/95 p-1.5 shadow-xl shadow-black/12 backdrop-blur-md dark:border-white/10 dark:bg-[#171717]/95 md:hidden"
      >
        <ul className="grid grid-cols-5 gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all ${
                    isActive
                      ? 'bg-[#0c3b1f] font-bold text-[#a4e3b1] shadow-xs dark:bg-[#72cc8a] dark:text-[#0a0a0a]'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
