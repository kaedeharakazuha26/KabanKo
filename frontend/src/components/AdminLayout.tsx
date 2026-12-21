import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, ReceiptText, Shield, Users } from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/transactions', label: 'Transactions', icon: ReceiptText, end: false },
] as const;

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    const res = await logout();
    showToast(res.message, res.wittyMessage, 'info');
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface text-ink md:flex">
      {/* Desktop Dark-Slate Admin Sidebar */}
      <aside
        data-surface="dark"
        className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-800 md:bg-surface-dark md:text-slate-100"
      >
        <div className="border-b border-slate-800 px-5 py-5">
          <Logo inverted showTagline size="sm" />
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-accent-bright uppercase">
            <Shield className="h-3 w-3" aria-hidden="true" />
            <span>Admin Portal</span>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-emerald-500/35 bg-emerald-500/15 font-semibold text-accent-bright'
                    : 'border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          {user ? (
            <div className="mb-3 rounded-xl border border-slate-700/80 bg-surface-dark-card p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
                <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-accent-bright uppercase">
                  Admin
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">@{user.username}</p>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-600 bg-transparent px-3.5 text-sm font-semibold text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header
          data-surface="dark"
          className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-800 bg-surface-dark px-4 py-3 text-white md:hidden"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo inverted size="sm" />
            <span className="shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-accent-bright uppercase">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 sm:px-6 md:px-8 md:py-8 lg:px-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        data-surface="dark"
        aria-label="Admin mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-surface-dark/95 text-slate-300 backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-3">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 font-semibold text-accent-bright'
                      : 'text-slate-300 hover:text-white'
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
