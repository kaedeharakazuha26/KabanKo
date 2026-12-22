import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Flag,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import { BaryaSaysCard } from './BaryaMascot';
import { UserAvatar } from './UserAvatar';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { COPY } from '../lib/copy';
import { formatManilaDateTime } from '../lib/format';
import { ADMIN_COUNTS_CHANGED_EVENT } from '../lib/reportMeta';
import { APP_VERSION_LABEL } from '../lib/version';
import type { AdminNotificationDto, AdminNotificationsResponse } from '../types/api';

const POLL_INTERVAL_MS = 30_000;

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/transactions', label: 'Transactions', icon: ReceiptText, end: false },
  { to: '/admin/reports', label: 'Reports', icon: Flag, end: false },
] as const;

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<AdminNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [openReportsCount, setOpenReportsCount] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const bellContainerRef = useRef<HTMLDivElement | null>(null);
  const bellButtonRef = useRef<HTMLButtonElement | null>(null);

  const fetchAlerts = useCallback(async () => {
    const [notifResult, openCountResult] = await Promise.allSettled([
      api.get<AdminNotificationsResponse>('/admin/notifications'),
      api.get<{ openCount: number }>('/admin/reports-inbox/open-count'),
    ]);

    if (notifResult.status === 'fulfilled' && notifResult.value?.data) {
      const payload = notifResult.value.data;
      setUnreadCount(typeof payload.unreadCount === 'number' ? payload.unreadCount : 0);
      setNotifications(Array.isArray(payload.items) ? payload.items : []);
    }
    if (openCountResult.status === 'fulfilled' && openCountResult.value?.data) {
      const count = openCountResult.value.data.openCount;
      setOpenReportsCount(typeof count === 'number' ? count : 0);
    }
  }, []);

  useEffect(() => {
    void fetchAlerts();
    const intervalId = window.setInterval(() => {
      void fetchAlerts();
    }, POLL_INTERVAL_MS);

    const handleCountsChanged = () => {
      void fetchAlerts();
    };
    window.addEventListener(ADMIN_COUNTS_CHANGED_EVENT, handleCountsChanged);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(ADMIN_COUNTS_CHANGED_EVENT, handleCountsChanged);
    };
  }, [fetchAlerts]);

  useEffect(() => {
    if (!bellOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        bellContainerRef.current &&
        event.target instanceof Node &&
        !bellContainerRef.current.contains(event.target)
      ) {
        setBellOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setBellOpen(false);
        bellButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [bellOpen]);

  const handleLogout = async () => {
    const res = await logout();
    showToast(res.message, res.wittyMessage, 'info');
    navigate('/admin/login', { replace: true });
  };

  const handleNotificationClick = async (item: AdminNotificationDto) => {
    if (!item.read) {
      try {
        await api.patch<AdminNotificationDto>(`/admin/notifications/${item.id}/read`);
        setNotifications((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Navigate even if marking read fails transiently.
      }
    }
    setBellOpen(false);
    navigate(item.type === 'NEW_REPORT' ? '/admin/reports' : '/admin/users');
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.post<{ unreadCount: number }>('/admin/notifications/read-all');
      setNotifications((prev) => prev.map((entry) => ({ ...entry, read: true })));
      setUnreadCount(0);
    } catch {
      showToast('Could not mark notifications as read.', 'Please try again.', 'error');
    } finally {
      setMarkingAll(false);
    }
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
                `flex min-h-[44px] items-center justify-between gap-2 rounded-2xl px-4 text-sm transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-100/90 via-teal-50/90 to-amber-50/80 font-bold text-brand shadow-xs ring-1 ring-emerald-200/80'
                    : 'font-medium text-ink-secondary hover:bg-emerald-50/70 hover:text-ink'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {to === '/admin/reports' && openReportsCount > 0 ? (
                <span
                  aria-label={`${openReportsCount} open reports`}
                  className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums"
                >
                  {openReportsCount > 99 ? '99+' : openReportsCount}
                </span>
              ) : null}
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
        {/* Shared Responsive Header (Mobile top bar + slim Desktop notification bar) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-emerald-200/60 bg-white/85 px-4 py-3 backdrop-blur-md md:bg-white/65 md:px-8 md:py-2.5 lg:px-10">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <Logo size="sm" badge="gold" />
            <span className="shrink-0 rounded-full border border-amber-200 bg-gold-soft px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-800 uppercase">
              Admin
            </span>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span className="text-xs font-semibold text-ink-muted">Vault Control Center</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle compact />
            {/* Notification Bell & Popover */}
            <div ref={bellContainerRef} className="relative">
              <button
                ref={bellButtonRef}
                type="button"
                onClick={() => {
                  setBellOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      void fetchAlerts();
                    }
                    return next;
                  });
                }}
                aria-label={
                  unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
                }
                aria-expanded={bellOpen}
                aria-haspopup="true"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-white text-ink-secondary shadow-2xs transition-colors hover:bg-emerald-50 hover:text-brand"
              >
                <Bell className="h-4.5 w-4.5" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span
                    data-testid="notification-badge"
                    className="absolute -top-1 -right-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber-600 px-1 py-0.5 text-[10px] font-extrabold leading-none text-white ring-2 ring-white tabular-nums"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <div
                  role="region"
                  aria-label="Admin notifications"
                  className="animate-modal-enter absolute right-0 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-3xl border border-emerald-200/80 bg-white/95 shadow-xl shadow-emerald-950/12 backdrop-blur-md"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-emerald-100 px-4 py-3">
                    <div>
                      <p className="text-sm font-extrabold text-ink">Notifications</p>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      disabled={unreadCount === 0 || markingAll}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-emerald-200 bg-brand-soft px-3 text-[11px] font-bold text-brand transition-colors hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mark all read</span>
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-ink-muted">
                      No notifications yet. The vault is quiet.
                    </p>
                  ) : (
                    <ul className="max-h-96 divide-y divide-emerald-100/80 overflow-y-auto">
                      {notifications.map((item) => {
                        const isReport = item.type === 'NEW_REPORT';
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => void handleNotificationClick(item)}
                              data-no-lift="true"
                              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-emerald-50/70 ${
                                item.read ? 'bg-white' : 'bg-emerald-50/45'
                              }`}
                            >
                              <span
                                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                  isReport
                                    ? 'bg-gold-soft text-amber-800'
                                    : 'bg-teal-100 text-teal-800'
                                }`}
                              >
                                {isReport ? (
                                  <Flag className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="truncate text-xs font-bold text-ink">
                                    {item.title}
                                  </p>
                                  {!item.read ? (
                                    <span
                                      aria-label="Unread"
                                      className="h-2 w-2 shrink-0 rounded-full bg-amber-600"
                                    />
                                  ) : null}
                                </div>
                                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-secondary">
                                  {item.message}
                                </p>
                                <p className="mt-1 text-[10px] text-ink-muted">
                                  {formatManilaDateTime(item.createdAt)}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-ink transition-colors hover:bg-emerald-50 md:hidden"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="animate-page-enter mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-24 sm:px-6 md:px-7 md:py-6 lg:px-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Floating Pill Bottom Navigation Dock */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-3 bottom-3 z-30 rounded-full border border-[#e6e6e2] bg-[#ecece9]/95 p-1.5 shadow-xl shadow-black/12 backdrop-blur-md dark:border-white/10 dark:bg-[#171717]/95 md:hidden"
      >
        <ul className="grid grid-cols-4 gap-0.5">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all ${
                    isActive
                      ? 'bg-[#0c3b1f] font-bold text-[#a4e3b1] shadow-xs dark:bg-[#72cc8a] dark:text-[#0a0a0a]'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                <span className="relative">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {to === '/admin/reports' && openReportsCount > 0 ? (
                    <span className="absolute -top-1.5 -right-2 inline-flex min-w-[15px] items-center justify-center rounded-full bg-amber-600 px-1 text-[9px] font-extrabold leading-tight text-white tabular-nums">
                      {openReportsCount > 99 ? '99+' : openReportsCount}
                    </span>
                  ) : null}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
