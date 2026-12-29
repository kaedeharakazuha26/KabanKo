import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
import { AmbientGlassBackdrop } from './AmbientGlassBackdrop';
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
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'MAIN' },
  { to: '/cash-in', label: 'Cash In', icon: PlusCircle, group: 'MAIN' },
  { to: '/transfer', label: 'Transfer', icon: ArrowLeftRight, group: 'MAIN' },
  { to: '/transactions', label: 'Transactions', icon: History, group: 'WORKSPACE' },
  { to: '/settings', label: 'Settings', icon: Settings, group: 'WORKSPACE' },
] as const;

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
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

  const mainItems = NAV_ITEMS.filter((item) => item.group === 'MAIN');
  const workspaceItems = NAV_ITEMS.filter((item) => item.group === 'WORKSPACE');

  const renderNavLink = ({ to, label, icon: Icon }: (typeof NAV_ITEMS)[number]) => (
    <NavLink
      key={to}
      to={to}
      className={({ isActive }) =>
        `group relative flex min-h-[42px] items-center gap-3 rounded-2xl px-3.5 text-sm transition-all duration-200 ${
          isActive
            ? 'glass-nav-pill-active font-bold'
            : 'font-medium text-ink-secondary hover:bg-white/55 hover:text-ink dark:hover:bg-white/10'
        }`
      }
    >
      <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </NavLink>
  );

  return (
    <div className="glass-canvas-customer relative min-h-screen text-ink md:flex">
      <AmbientGlassBackdrop variant="customer" />

      {/* Desktop Floating Glossy Sidebar Rail */}
      <div className="relative z-30 hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:p-3.5">
        <aside
          aria-label="Customer sidebar"
          className="glass-sidebar relative flex h-full w-[248px] flex-col rounded-[2rem]"
        >
          {/* Header Logo */}
          <div className="flex items-center px-4 pt-4 pb-3">
            <Logo showTagline size="sm" />
          </div>

          {/* Mascot Says Card */}
          <div className="px-3.5 pb-2.5">
            <BaryaSaysCard message={COPY.baryaCustomerSays} />
          </div>

          {/* Navigation Links */}
          <nav
            aria-label="Customer navigation"
            className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2"
          >
            <div className="space-y-1">
              <p className="px-3 pb-0.5 text-[10px] font-extrabold tracking-widest text-ink-subtle uppercase">
                Main
              </p>
              {mainItems.map(renderNavLink)}
            </div>

            <div className="space-y-1">
              <p className="px-3 pb-0.5 text-[10px] font-extrabold tracking-widest text-ink-subtle uppercase">
                Workspace
              </p>
              {workspaceItems.map(renderNavLink)}
            </div>
          </nav>

          {/* Footer: Share Card, Theme Toggle, Profile & Logout */}
          <div className="space-y-2.5 border-t border-black/6 p-3 dark:border-white/10">
            {user?.accountNumber ? (
              <div className="rounded-2xl border border-white/75 bg-white/55 p-2.5 backdrop-blur-md dark:border-white/10 dark:bg-white/6">
                <p className="text-[10px] font-extrabold tracking-wider text-brand uppercase">
                  Share your kaban
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-black/6 bg-white/80 px-2.5 py-1 dark:border-white/10 dark:bg-black/30">
                  <span className="truncate font-mono text-xs font-bold text-ink tabular-nums">
                    {user.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAccountNumber}
                    aria-label="Copy sidebar account number"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-brand transition-colors hover:bg-emerald-500/15"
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
                <div className="relative shrink-0">
                  <UserAvatar
                    avatarId={user?.avatarId}
                    size="sm"
                    alt={`${user?.fullName ?? 'Customer'} profile picture`}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-[#38cba0] ring-2 ring-white dark:ring-[#121c18]"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {user?.fullName ?? 'Customer'}
                  </p>
                  <p className="text-[10px] font-medium text-ink-muted">
                    <span className="font-mono font-semibold text-brand tabular-nums">
                      {APP_VERSION_LABEL}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <ThemeToggle compact className="rounded-full" />
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/75 bg-white/65 text-ink-secondary transition-colors hover:bg-white hover:text-brand dark:border-white/12 dark:bg-white/8"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Mobile Glossy Top Bar */}
        <header className="glass-topbar sticky top-0 z-30 flex items-center justify-between px-4 py-2.5 md:hidden">
          <div className="flex items-center gap-2">
            <Logo size="sm" />
            <span className="rounded-full border border-white/70 bg-white/60 px-2 py-0.5 font-mono text-[10px] font-bold text-brand tabular-nums dark:border-white/15 dark:bg-white/10">
              {APP_VERSION_LABEL}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle compact className="rounded-full" />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/75 bg-white/70 px-3 text-xs font-bold text-ink transition-colors hover:bg-white dark:border-white/15 dark:bg-white/10"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-24 sm:px-6 md:px-6 md:py-6 lg:px-8">
          {/* Keyed wrapper gives every route / tab switch a smooth glossy transition */}
          <div key={location.pathname} className="animate-route-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Floating Glossy Pill Bottom Navigation Dock */}
      <nav
        aria-label="Mobile navigation"
        className="glass-dock fixed inset-x-3 bottom-3 z-30 rounded-full p-1.5 md:hidden"
      >
        <ul className="grid grid-cols-5 gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all duration-200 ${
                    isActive
                      ? 'glass-nav-pill-active font-bold'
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
