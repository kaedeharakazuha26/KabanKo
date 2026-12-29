import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import kabankoLogoMark from '../assets/kabanko-logo-mark.png';
import { AmbientGlassBackdrop } from './AmbientGlassBackdrop';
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
const ADMIN_SIDEBAR_STORAGE_KEY = 'kabanko_admin_sidebar_collapsed';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/transactions', label: 'Transactions', icon: ReceiptText, end: false },
  { to: '/admin/reports', label: 'Reports', icon: Flag, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
] as const;

/**
 * Glossy Collapsible Admin Workspace (inspired by Glass Sidebar UI + Admin Dashboard V45):
 * - Desktop: floating collapsible glass sidebar rail + sleek glossy utility topbar.
 * - Mobile: glossy topbar + floating pill bottom dock.
 */
export function AdminLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ADMIN_SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(ADMIN_SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage errors.
    }
  }, [collapsed]);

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
    <div className="glass-canvas-admin relative flex min-h-screen text-ink">
      <AmbientGlassBackdrop variant="admin" />

      {/* Desktop Floating Collapsible Glossy Admin Sidebar Rail */}
      <div className="relative z-30 hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:p-3.5">
        <aside
          aria-label="Admin sidebar"
          className={`glass-sidebar relative flex h-full flex-col transition-[width,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            collapsed ? 'w-[68px] rounded-[2rem]' : 'w-[248px] rounded-[2rem]'
          }`}
        >
          {/* Floating Edge Collapse/Expand Chevron Button */}
          <button
            type="button"
            data-no-lift
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute top-6 -right-3 z-40 inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/90 bg-white text-ink shadow-md shadow-black/15 transition-transform duration-200 hover:scale-110 dark:border-white/20 dark:bg-[#1e2d27] dark:text-[#66e0be]"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          {/* Brand Logo */}
          <div
            className={`flex flex-col pt-4 pb-3 ${collapsed ? 'items-center px-2' : 'px-4'}`}
          >
            {collapsed ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#0f241c] to-[#1d5e48] shadow-md ring-2 ring-[#38cba0]/50">
                <img src={kabankoLogoMark} alt="KabanKo Admin" className="h-6 w-6 object-contain" />
              </div>
            ) : (
              <>
                <Logo showTagline size="sm" badge="gold" />
                <div className="mt-2.5 inline-flex w-fit items-center gap-1.5 rounded-full border border-[#38cba0]/40 bg-[#38cba0]/14 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0f5e48] uppercase dark:text-[#66e0be]">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  <span>Vault Admin</span>
                </div>
              </>
            )}
          </div>

          {!collapsed ? (
            <div className="px-3.5 pb-2.5">
              <BaryaSaysCard message={COPY.baryaAdminSays} variant="admin" />
            </div>
          ) : null}

          {/* Admin Navigation Links */}
          <nav
            aria-label="Admin navigation"
            className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-2"
          >
            {!collapsed ? (
              <p className="px-3 pb-0.5 text-[10px] font-extrabold tracking-widest text-ink-subtle uppercase">
                Control Center
              </p>
            ) : null}

            {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  `group relative flex min-h-[42px] items-center rounded-2xl text-sm transition-all duration-200 ${
                    collapsed
                      ? 'mx-auto w-11 justify-center px-0'
                      : 'justify-between gap-2 px-3.5'
                  } ${
                    isActive
                      ? 'glass-admin-pill-active font-bold'
                      : 'font-medium text-ink-secondary hover:bg-white/55 hover:text-ink dark:hover:bg-white/10'
                  }`
                }
              >
                <span className="relative flex items-center gap-3">
                  <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
                  {collapsed && to === '/admin/reports' && openReportsCount > 0 ? (
                    <span className="absolute -top-1.5 -right-2 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#ff8166] px-1 text-[9px] font-extrabold leading-tight text-white tabular-nums">
                      {openReportsCount > 99 ? '99+' : openReportsCount}
                    </span>
                  ) : null}
                </span>

                {!collapsed && to === '/admin/reports' && openReportsCount > 0 ? (
                  <span
                    aria-label={`${openReportsCount} open reports`}
                    className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#ff8166] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white tabular-nums"
                  >
                    {openReportsCount > 99 ? '99+' : openReportsCount}
                  </span>
                ) : null}

                {collapsed ? (
                  <span
                    aria-hidden="true"
                    className="glass-tooltip pointer-events-none absolute left-[calc(100%+12px)] z-50 hidden -translate-x-1 rounded-xl px-2.5 py-1 text-[11px] font-bold whitespace-nowrap opacity-0 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 md:inline-flex"
                  >
                    {label}
                    {to === '/admin/reports' && openReportsCount > 0 ? ` (${openReportsCount})` : ''}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </nav>

          {/* Footer */}
          <div
            className={`space-y-2.5 border-t border-black/6 p-3 dark:border-white/10 ${
              collapsed ? 'flex flex-col items-center px-2' : ''
            }`}
          >
            {!collapsed ? (
              <div className="rounded-2xl border border-white/75 bg-white/55 px-3 py-2 text-[11px] font-semibold backdrop-blur-md dark:border-white/10 dark:bg-white/6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-ink">
                    <span className="h-2 w-2 rounded-full bg-[#38cba0]" aria-hidden="true" />
                    Asia/Manila
                  </span>
                  <span className="font-mono text-[10px] font-bold text-brand tabular-nums">
                    {APP_VERSION_LABEL}
                  </span>
                </div>
              </div>
            ) : null}

            {collapsed ? (
              <>
                <ThemeToggle compact className="rounded-full" />
                {user ? (
                  <div className="relative" title={user.fullName}>
                    <UserAvatar
                      avatarId={user.avatarId}
                      size="sm"
                      alt={`${user.fullName} profile picture`}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-[#38cba0] ring-2 ring-white dark:ring-[#121c18]"
                    />
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/75 bg-white/60 text-ink-secondary transition-colors hover:border-[#ff8166]/45 hover:text-[#d64527] dark:border-white/12 dark:bg-white/8"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : user ? (
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatarId={user.avatarId}
                      size="sm"
                      alt={`${user.fullName} profile picture`}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full bg-[#38cba0] ring-2 ring-white dark:ring-[#121c18]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{user.fullName}</p>
                    <p className="truncate text-[10px] text-ink-muted">@{user.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/75 bg-white/65 text-ink-secondary transition-colors hover:border-[#ff8166]/45 hover:text-[#d64527] dark:border-white/12 dark:bg-white/8"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Glossy Utility Top Bar */}
        <header className="glass-topbar sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 md:hidden">
            <Logo size="sm" badge="gold" />
            <span className="shrink-0 rounded-full border border-[#38cba0]/40 bg-[#38cba0]/14 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-[#0f5e48] uppercase dark:text-[#66e0be]">
              Admin
            </span>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <span className="h-2 w-2 rounded-full bg-[#38cba0]" aria-hidden="true" />
            <span className="text-xs font-bold text-ink-muted">Vault Control Center</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Notification Bell & Glossy Popover */}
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
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/75 bg-white/70 text-ink-secondary backdrop-blur-md transition-colors hover:border-[#38cba0]/50 hover:text-ink dark:border-white/12 dark:bg-white/8"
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
                  className="glass-sidebar animate-modal-enter absolute right-0 mt-2 w-[min(92vw,350px)] overflow-hidden rounded-3xl"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-black/8 px-4 py-3 dark:border-white/10">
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
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-[#38cba0]/20 px-3 text-[11px] font-bold text-[#0f5e48] transition-colors hover:bg-[#38cba0]/35 disabled:opacity-50 dark:text-[#66e0be]"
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
                    <ul className="max-h-96 divide-y divide-black/6 overflow-y-auto dark:divide-white/8">
                      {notifications.map((item) => {
                        const isReport = item.type === 'NEW_REPORT';
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => void handleNotificationClick(item)}
                              data-no-lift="true"
                              className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#38cba0]/12 ${
                                item.read ? 'bg-transparent' : 'bg-[#38cba0]/10'
                              }`}
                            >
                              <span
                                className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                  isReport
                                    ? 'bg-[#ff8166]/20 text-[#ff8166]'
                                    : 'bg-[#38cba0]/20 text-[#2ec7a0]'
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

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/75 bg-white/70 px-3 text-xs font-bold text-ink backdrop-blur-md transition-colors hover:border-[#ff8166]/45 hover:text-[#d64527] dark:border-white/12 dark:bg-white/8 md:hidden"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-6">
          {/* Keyed wrapper animates every admin tab/page transition */}
          <div key={location.pathname} className="animate-route-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Floating Glossy Pill Bottom Navigation Dock */}
      <nav
        aria-label="Admin mobile navigation"
        className="glass-dock fixed inset-x-3 bottom-3 z-30 rounded-full p-1.5 md:hidden"
      >
        <ul className="grid grid-cols-5 gap-0.5">
          {ADMIN_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  `relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10px] font-semibold transition-all duration-200 ${
                    isActive
                      ? 'glass-admin-pill-active font-bold'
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
