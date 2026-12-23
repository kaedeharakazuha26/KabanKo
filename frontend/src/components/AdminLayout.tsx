import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Flag,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Users,
} from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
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

/**
 * Lucent-inspired Admin workspace layout:
 * - Desktop: full-width workspace with centered sliding-mint pill top navigation bar.
 * - Mobile: clean top bar + floating pill bottom dock.
 */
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
    <div className="lucent-admin-shell flex min-h-screen flex-col text-ink">
      {/* Lucent-Style Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-emerald-200/60 bg-white/85 backdrop-blur-md dark:border-white/8 dark:bg-[#111916]/88">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Left: Logo + Admin Chip */}
          <div className="flex min-w-0 items-center gap-2.5">
            <Logo size="sm" badge="gold" />
            <span className="hidden shrink-0 rounded-full border border-[#2ec7a0]/35 bg-[#2ec7a0]/12 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0f5e48] uppercase dark:text-[#66e0be] sm:inline-flex">
              Admin
            </span>
            <span className="hidden font-mono text-[10px] font-bold text-ink-muted tabular-nums lg:inline">
              {APP_VERSION_LABEL}
            </span>
          </div>

          {/* Center: Desktop Sliding-Pill Navigation (matches Lucent's signature top tabs) */}
          <nav
            aria-label="Admin navigation"
            className="hidden items-center gap-1 rounded-full border border-border bg-[#eef3f0]/80 p-1 dark:border-white/10 dark:bg-[#1a2621]/90 md:flex"
          >
            {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-4 text-xs font-bold whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? 'bg-[#38cba0] text-[#091813] shadow-sm shadow-[#2ec7a0]/30'
                      : 'text-ink-secondary hover:bg-white/70 hover:text-ink dark:hover:bg-white/8'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {to === '/admin/reports' && openReportsCount > 0 ? (
                  <span
                    aria-label={`${openReportsCount} open reports`}
                    className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#ff8166] px-1 py-0.5 text-[9px] font-extrabold leading-none text-white tabular-nums"
                  >
                    {openReportsCount > 99 ? '99+' : openReportsCount}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>

          {/* Right: Bell, Theme Toggle, Admin Avatar & Sign Out */}
          <div className="flex shrink-0 items-center gap-2">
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
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-white text-ink-secondary transition-colors hover:border-[#38cba0]/50 hover:text-ink dark:border-white/10 dark:bg-[#1a2621]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 ? (
                  <span
                    data-testid="notification-badge"
                    className="absolute -top-0.5 -right-0.5 inline-flex min-w-[17px] items-center justify-center rounded-full bg-[#ff8166] px-1 py-0.5 text-[9px] font-extrabold leading-none text-white ring-2 ring-white dark:ring-[#111916] tabular-nums"
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <div
                  role="region"
                  aria-label="Admin notifications"
                  className="animate-modal-enter absolute right-0 mt-2 w-[min(92vw,350px)] overflow-hidden rounded-3xl border border-border bg-white/95 shadow-2xl shadow-black/20 backdrop-blur-md dark:border-white/12 dark:bg-[#1a2621]/95"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 dark:border-white/10">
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
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#38cba0]/18 px-3 text-[11px] font-bold text-[#0f5e48] transition-colors hover:bg-[#38cba0]/30 disabled:opacity-50 dark:text-[#66e0be]"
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
                    <ul className="max-h-96 divide-y divide-border overflow-y-auto dark:divide-white/8">
                      {notifications.map((item) => {
                        const isReport = item.type === 'NEW_REPORT';
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => void handleNotificationClick(item)}
                              data-no-lift="true"
                              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#38cba0]/10 ${
                                item.read ? 'bg-transparent' : 'bg-[#38cba0]/8'
                              }`}
                            >
                              <span
                                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                  isReport
                                    ? 'bg-[#ff8166]/18 text-[#ff8166]'
                                    : 'bg-[#38cba0]/18 text-[#2ec7a0]'
                                }`}
                              >
                                {isReport ? (
                                  <Flag className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Users className="h-4 w-4" aria-hidden="true" />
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
                                      className="h-2 w-2 shrink-0 rounded-full bg-[#ff8166]"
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

            <ThemeToggle compact className="rounded-full" />

            {user ? (
              <div className="hidden items-center gap-2 rounded-full border border-border bg-white py-0.5 pr-2 pl-0.5 dark:border-white/10 dark:bg-[#1a2621] lg:flex">
                <UserAvatar avatarId={user.avatarId} size="xs" alt={`${user.fullName} avatar`} />
                <span className="max-w-[110px] truncate text-xs font-bold text-ink">
                  {user.firstName}
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-white px-3 text-xs font-bold text-ink transition-colors hover:border-[#ff8166]/45 hover:text-[#d64527] dark:border-white/10 dark:bg-[#1a2621] dark:hover:text-[#ff9c87]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area — Full Spacious Desktop Canvas */}
      <main className="animate-page-enter mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-6">
        <Outlet />
      </main>

      {/* Mobile Floating Pill Bottom Navigation Dock */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-3 bottom-3 z-30 rounded-full border border-border bg-white/95 p-1.5 shadow-xl shadow-black/15 backdrop-blur-md dark:border-white/12 dark:bg-[#1a2621]/95 md:hidden"
      >
        <ul className="grid grid-cols-4 gap-0.5">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all ${
                    isActive
                      ? 'bg-[#38cba0] font-bold text-[#091813] shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                <span className="relative">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {to === '/admin/reports' && openReportsCount > 0 ? (
                    <span className="absolute -top-1.5 -right-2 inline-flex min-w-[15px] items-center justify-center rounded-full bg-[#ff8166] px-1 text-[9px] font-extrabold leading-tight text-white tabular-nums">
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
