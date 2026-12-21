import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, ReceiptText, Shield, Users } from 'lucide-react';
import { BaryaSaysCard } from './BaryaMascot';
import { UserAvatar } from './UserAvatar';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { COPY } from '../lib/copy';
import { APP_VERSION_LABEL } from '../lib/version';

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
    <div className="bg-kabanko-admin-mesh min-h-screen text-ink md:flex">
      {/* Desktop Airy KabanKo Admin Sidebar (emerald / teal / warm gold) */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-68 md:shrink-0 md:flex-col md:border-r md:border-emerald-200/70 md:bg-white/85 md:backdrop-blur-md">
        <div className="px-5 pt-5 pb-4">
          <Logo showTagline size="sm" badge="gold" />
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-gold-soft px-3 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
            <Shield className="h-3 w-3" aria-hidden="true" />
            <span>Vault Admin</span>
          </div>
        </div>

        <div className="px-4 pb-3">
          <BaryaSaysCard message={COPY.baryaAdminSays} variant="admin" />
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-2xl px-4 text-sm transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-100/90 via-teal-50/90 to-amber-50/80 font-bold text-brand shadow-xs ring-1 ring-emerald-200/80'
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
          <div className="rounded-2xl border border-amber-200/75 bg-gradient-to-br from-amber-50/75 via-white to-emerald-50/60 p-3">
            <p className="text-[10px] font-extrabold tracking-wider text-amber-800 uppercase">
              Vault Status
            </p>
            <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-ink">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Asia/Manila
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-brand ring-1 ring-emerald-200/80 tabular-nums">
                {APP_VERSION_LABEL}
              </span>
            </div>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar avatarId={user.avatarId} size="sm" alt={`${user.fullName} profile picture`} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-ink-muted">@{user.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-white text-ink-secondary transition-colors hover:bg-emerald-50 hover:text-brand"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-emerald-200/60 bg-white/85 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <Logo size="sm" badge="gold" />
            <span className="shrink-0 rounded-full border border-amber-200 bg-gold-soft px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-800 uppercase">
              Admin
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-emerald-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:px-8 md:py-8 lg:px-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-emerald-200/70 bg-white/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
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
                      ? 'bg-emerald-50/90 font-bold text-brand'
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
