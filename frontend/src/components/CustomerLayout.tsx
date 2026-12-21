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
  ShieldCheck,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { copyToClipboard } from '../lib/format';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/cash-in', label: 'Cash In', icon: PlusCircle },
  { to: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
  { to: '/transactions', label: 'Transactions', icon: History },
  { to: '/security', label: 'Security', icon: ShieldCheck },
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
    <div className="min-h-screen bg-surface text-ink md:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface-card">
        <div className="border-b border-border px-5 py-5">
          <Logo showTagline size="sm" />
        </div>

        <nav aria-label="Customer navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-soft font-semibold text-brand'
                    : 'text-ink-secondary hover:bg-slate-100 hover:text-ink'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-4">
          {user ? (
            <div className="mb-3 rounded-xl border border-border bg-surface p-3">
              <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
              {user.accountNumber ? (
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-semibold text-ink-muted tabular-nums">
                    {user.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyAccountNumber}
                    aria-label="Copy sidebar account number"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-slate-200 hover:text-ink"
                  >
                    {copiedAccount ? (
                      <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border-control bg-surface-card px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface-card px-4 py-3 md:hidden">
          <Logo size="sm" />
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border-control bg-surface-card px-3 text-xs font-semibold text-ink transition-colors hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Exit</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:px-8 md:py-8 lg:px-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface-card/95 backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-soft/60 font-semibold text-brand'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
