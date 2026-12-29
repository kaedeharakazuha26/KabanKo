import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { InstallAppCard } from '../../components/InstallAppCard';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import { formatManilaDate, formatManilaDateTime } from '../../lib/format';
import type {
  AuthResponse,
  ExtractedApiError,
  SecurityEventType,
  SecurityLogDto,
} from '../../types/api';

const EVENT_BADGES: Record<SecurityEventType, { label: string; className: string }> = {
  REGISTER: {
    label: 'Register',
    className: 'border-[#38cba0]/40 bg-[#38cba0]/15 text-[#0f5e48] dark:text-[#66e0be]',
  },
  LOGIN_SUCCESS: {
    label: 'Login Success',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200',
  },
  LOGIN_FAILED: {
    label: 'Login Failed',
    className: 'border-danger-border bg-danger-bg text-danger-text',
  },
  LOGOUT: {
    label: 'Logout',
    className: 'border-border bg-slate-100 text-ink-secondary dark:border-white/15 dark:bg-white/10 dark:text-ink-secondary',
  },
  PASSWORD_CHANGED: {
    label: 'Password Changed',
    className: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200',
  },
  ACCOUNT_ACTIVATED: {
    label: 'Account Activated',
    className: 'border-[#38cba0]/40 bg-[#38cba0]/15 text-[#0f5e48] dark:text-[#66e0be]',
  },
  ACCOUNT_DEACTIVATED: {
    label: 'Account Deactivated',
    className: 'border-danger-border bg-danger-bg text-danger-text',
  },
  TRANSACTION_REVERSED: {
    label: 'Transaction Reversed',
    className: 'border-amber-200 bg-gold-soft text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200',
  },
};

export function AdminSettingsPage() {
  const { user, logout, updateToken } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [passwordError, setPasswordError] = useState<ExtractedApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  const [logs, setLogs] = useState<SecurityLogDto[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState<ExtractedApiError | null>(null);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError(null);
    try {
      const { data } = await api.get<SecurityLogDto[]>('/admin/security/logs');
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setLogsError(extractApiError(err));
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);

    const nextErrors: {
      currentPassword?: string;
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    if (!currentPassword) {
      nextErrors.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      nextErrors.newPassword = 'New password is required.';
    } else if (newPassword.length < 8) {
      nextErrors.newPassword = 'New password must be at least 8 characters.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (newPassword && confirmPassword !== newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.put<AuthResponse>('/admin/security/password', {
        currentPassword,
        newPassword,
      });

      updateToken(data.token, data.user);
      showToast(data.message || 'Admin password updated.', data.wittyMessage, 'success');

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      void loadLogs();
    } catch (error) {
      const extracted = extractApiError(error);
      setPasswordError(extracted);
      if (extracted.fieldErrors) {
        setFieldErrors({
          currentPassword: extracted.fieldErrors.currentPassword,
          newPassword: extracted.fieldErrors.newPassword,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const res = await logout();
    showToast(res.message, res.wittyMessage, 'info');
    navigate('/admin/login', { replace: true });
  };

  const status = user?.status ?? 'ACTIVE';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-[#38cba0]/40 bg-[#38cba0]/14 px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-[#0f5e48] uppercase dark:text-[#66e0be]">
            <Shield className="h-3 w-3" aria-hidden="true" />
            <span>Admin Security</span>
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage your admin password, appearance, and recent security activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="glass-pill inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-ink transition-colors hover:border-[#ff8166]/45 hover:text-[#d64527]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </header>

      {/* Appearance */}
      <section aria-label="Appearance" className="lucent-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-ink">Appearance</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Switch between light and dark frosted glass modes. Saved on this device.
            </p>
          </div>
          <div
            role="group"
            aria-label="Theme mode"
            className="glass-pill inline-flex rounded-2xl p-1"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all ${
                theme === 'light'
                  ? 'bg-white text-ink shadow-xs dark:bg-white/15 dark:text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all ${
                theme === 'dark'
                  ? 'glass-admin-pill-active shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        </div>
      </section>

      {/* Install PWA App Card */}
      <InstallAppCard variant="admin" />

      {/* Account Info & Change Admin Password */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
        <section aria-label="Admin account summary" className="lucent-card rounded-3xl p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#38cba0]/20 text-[#0f5e48] dark:text-[#66e0be]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-bold text-ink">Admin Account</h2>
            </div>
            <span className="inline-flex rounded-full border border-[#38cba0]/40 bg-[#38cba0]/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-[#0f5e48] dark:text-[#66e0be]">
              {status}
            </span>
          </div>

          {user ? (
            <dl className="mt-5 divide-y divide-black/8 text-sm dark:divide-white/10">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Name</dt>
                <dd className="font-semibold text-ink">{user.fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Username</dt>
                <dd className="font-mono font-semibold text-ink">@{user.username}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Role</dt>
                <dd className="font-semibold text-ink">Vault Administrator</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Created</dt>
                <dd className="font-medium text-ink">{formatManilaDate(user.createdAt)}</dd>
              </div>
            </dl>
          ) : null}

          <p className="mt-4 rounded-2xl border border-[#38cba0]/25 bg-[#38cba0]/10 px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
            Updating the admin password automatically revokes all other active admin sessions while
            keeping this browser signed in.
          </p>
        </section>

        <section aria-label="Change admin password" className="lucent-card rounded-3xl p-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-black/6 text-ink-secondary dark:bg-white/10">
              <Lock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">Change Admin Password</h2>
              <p className="text-xs text-ink-muted">Minimum 8 characters required.</p>
            </div>
          </div>

          {passwordError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{passwordError.message}</p>
                {passwordError.wittyMessage ? (
                  <p className="mt-0.5 text-xs leading-relaxed">{passwordError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <form onSubmit={handlePasswordSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-current-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Current password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.currentPassword)}
                  aria-describedby={
                    fieldErrors.currentPassword ? 'admin-current-password-error' : undefined
                  }
                  className="block min-h-[42px] w-full rounded-xl border border-border-control bg-white/75 px-3.5 pr-11 text-sm text-ink transition-colors focus:border-[#2ec7a0] focus:outline-none"
                  placeholder="Enter current password"
                />
                <button
                  type="button"
                  data-no-lift
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                >
                  {showCurrent ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.currentPassword ? (
                <p id="admin-current-password-error" className="mt-1 text-xs font-medium text-danger-text">
                  {fieldErrors.currentPassword}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-new-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                New password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={fieldErrors.newPassword ? 'admin-new-password-error' : undefined}
                  className="block min-h-[42px] w-full rounded-xl border border-border-control bg-white/75 px-3.5 pr-11 text-sm text-ink transition-colors focus:border-[#2ec7a0] focus:outline-none"
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  data-no-lift
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.newPassword ? (
                <p id="admin-new-password-error" className="mt-1 text-xs font-medium text-danger-text">
                  {fieldErrors.newPassword}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Confirm new password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword ? 'admin-confirm-password-error' : undefined
                  }
                  className="block min-h-[42px] w-full rounded-xl border border-border-control bg-white/75 px-3.5 pr-11 text-sm text-ink transition-colors focus:border-[#2ec7a0] focus:outline-none"
                  placeholder="Re-enter new password"
                />
                <button
                  type="button"
                  data-no-lift
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword ? (
                <p id="admin-confirm-password-error" className="mt-1 text-xs font-medium text-danger-text">
                  {fieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="glass-admin-pill-active inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-extrabold transition-all disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Updating password...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Update password</span>
                </>
              )}
            </button>
          </form>
        </section>
      </div>

      {/* Admin Security Logs */}
      <section aria-label="Security activity logs" className="lucent-card rounded-3xl p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#38cba0]/18 text-[#0f5e48] dark:text-[#66e0be]">
              <Shield className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">Security Activity Logs</h2>
              <p className="text-xs text-ink-muted">Recent admin sign-in and password events.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={logsLoading}
            className="glass-pill inline-flex min-h-[34px] items-center rounded-full px-3 text-xs font-bold text-ink-secondary hover:text-ink disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {logsLoading ? (
          <div className="mt-5 flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading activity logs...</span>
          </div>
        ) : logsError ? (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-sm text-danger-text"
          >
            <p className="font-semibold">{logsError.message}</p>
          </div>
        ) : logs.length === 0 ? (
          <p className="mt-5 text-sm text-ink-muted">No admin security events recorded yet.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-black/8 text-[11px] font-bold tracking-wider text-ink-muted uppercase dark:border-white/10">
                  <th className="pr-4 pb-2.5">Event</th>
                  <th className="pr-4 pb-2.5">Detail</th>
                  <th className="pr-4 pb-2.5">IP</th>
                  <th className="pb-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6 dark:divide-white/8">
                {logs.map((entry) => {
                  const badge = EVENT_BADGES[entry.eventType] ?? {
                    label: entry.eventType,
                    className: 'border-border bg-slate-100 text-ink-secondary',
                  };
                  return (
                    <tr key={entry.id}>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-ink-secondary">{entry.details}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-ink-muted tabular-nums">
                        {entry.ipAddress || '—'}
                      </td>
                      <td className="py-3 text-right text-xs whitespace-nowrap text-ink-muted tabular-nums">
                        {formatManilaDateTime(entry.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
