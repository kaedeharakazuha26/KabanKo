import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCog,
  type LucideIcon,
} from 'lucide-react';
import { InstallAppCard } from '../../components/InstallAppCard';
import { ReportProblemSection } from '../../components/ReportProblemSection';
import { AVATAR_OPTIONS, UserAvatar } from '../../components/UserAvatar';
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
  UserProfileDto,
} from '../../types/api';

const EVENT_BADGES: Record<SecurityEventType, { label: string; className: string }> = {
  REGISTER: {
    label: 'Register',
    className: 'border-brand-border bg-brand-soft text-brand',
  },
  LOGIN_SUCCESS: {
    label: 'Login Success',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  LOGIN_FAILED: {
    label: 'Login Failed',
    className: 'border-danger-border bg-danger-bg text-danger-text',
  },
  LOGOUT: {
    label: 'Logout',
    className: 'border-border bg-slate-100 text-ink-secondary',
  },
  PASSWORD_CHANGED: {
    label: 'Password Changed',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  ACCOUNT_ACTIVATED: {
    label: 'Account Activated',
    className: 'border-brand-border bg-brand-soft text-brand',
  },
  ACCOUNT_DEACTIVATED: {
    label: 'Account Deactivated',
    className: 'border-danger-border bg-danger-bg text-danger-text',
  },
  TRANSACTION_REVERSED: {
    label: 'Transaction Reversed',
    className: 'border-amber-200 bg-gold-soft text-amber-800',
  },
};

type SettingsTab = 'account' | 'report' | 'logs';

const SETTINGS_TABS: { id: SettingsTab; label: string; icon: LucideIcon }[] = [
  { id: 'account', label: 'Account Settings', icon: UserCog },
  { id: 'report', label: 'Report Issue', icon: LifeBuoy },
  { id: 'logs', label: 'Security Activity Logs', icon: Shield },
];

function parseSettingsTab(value: string | null): SettingsTab {
  if (value === 'report' || value === 'logs') {
    return value;
  }
  return 'account';
}

export function SecurityPage() {
  const { user, logout, updateToken, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseSettingsTab(searchParams.get('tab'));

  const handleTabChange = (nextTab: SettingsTab) => {
    if (nextTab === activeTab) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'account') {
          next.delete('tab');
        } else {
          next.set('tab', nextTab);
        }
        return next;
      },
      { replace: true },
    );
  };

  const [selectedAvatar, setSelectedAvatar] = useState<string>(user?.avatarId ?? 'sprout');
  const [savingAvatar, setSavingAvatar] = useState(false);

  useEffect(() => {
    if (user?.avatarId) {
      setSelectedAvatar(user.avatarId);
    }
  }, [user?.avatarId]);

  const handleSaveAvatar = async (avatarId: string) => {
    setSelectedAvatar(avatarId);
    setSavingAvatar(true);
    try {
      const { data } = await api.put<UserProfileDto>('/customer/security/avatar', { avatarId });
      updateUser(data);
      showToast('Profile picture updated!', 'Looking sharp in the vault.', 'success');
    } catch (err) {
      const extracted = extractApiError(err);
      showToast(extracted.message, extracted.wittyMessage, 'error');
      setSelectedAvatar(user?.avatarId ?? 'sprout');
    } finally {
      setSavingAvatar(false);
    }
  };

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
      const { data } = await api.get<SecurityLogDto[]>('/customer/security/logs');
      setLogs(data);
    } catch (err) {
      setLogsError(extractApiError(err));
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'logs') {
      void loadLogs();
    }
  }, [activeTab, loadLogs]);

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
      const { data } = await api.put<AuthResponse>('/customer/security/password', {
        currentPassword,
        newPassword,
      });

      // Keep active session authenticated while older tokens are revoked.
      updateToken(data.token, data.user);
      showToast(data.message || 'Password updated.', data.wittyMessage, 'success');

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
    navigate('/login', { replace: true });
  };

  const accountStatus = user?.accountStatus ?? user?.status ?? 'ACTIVE';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Customize your profile, manage password &amp; security logs, or report a problem.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-border-control bg-surface-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-slate-100"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </header>

      {/* Settings Tabs */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="card-soft-solid flex flex-wrap gap-2 rounded-2xl p-1.5"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`settings-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`settings-panel-${tab.id}`}
              onClick={() => handleTabChange(tab.id)}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-all sm:min-h-[42px] sm:flex-initial sm:gap-2 sm:px-4 sm:text-sm ${
                isSelected
                  ? 'btn-kabanko-gradient text-white shadow-xs'
                  : 'text-ink-secondary hover:bg-emerald-50/80 hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel: Account Settings */}
      {activeTab === 'account' ? (
        <div
          id="settings-panel-account"
          role="tabpanel"
          aria-labelledby="settings-tab-account"
          className="space-y-6"
        >
          {/* Appearance (Light / Dark Mode) */}
          <section aria-label="Appearance" className="card-soft-solid rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-ink">Appearance</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Switch between light and emerald-obsidian dark mode. Saved on this device.
                </p>
              </div>
              <div
                role="group"
                aria-label="Theme mode"
                className="inline-flex rounded-2xl border border-emerald-200/75 bg-emerald-50/70 p-1"
              >
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-all ${
                    theme === 'light'
                      ? 'bg-white text-brand shadow-xs'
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
                      ? 'btn-kabanko-gradient text-white shadow-xs'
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
          <InstallAppCard variant="customer" />

          {/* Profile Picture Picker Card */}
          <section aria-label="Profile picture" className="card-soft-solid rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <UserAvatar
              avatarId={selectedAvatar}
              size="xl"
              alt={`${user?.fullName ?? 'Your'} profile picture`}
            />
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <h2 className="text-lg font-bold text-ink">Profile Picture</h2>
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                Pick any avatar you like — saved to your account immediately.
              </p>
            </div>
          </div>
          {savingAvatar ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Saving...
            </span>
          ) : null}
        </div>

        <div className="mt-5 grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-12">
          {AVATAR_OPTIONS.map((option) => {
            const isSelected = selectedAvatar === option.id;
            return (
              <button
                key={option.id}
                type="button"
                disabled={savingAvatar}
                onClick={() => void handleSaveAvatar(option.id)}
                aria-pressed={isSelected}
                aria-label={`Choose ${option.label} avatar`}
                title={option.label}
                className={`relative flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition-all ${
                  isSelected
                    ? 'border-brand bg-brand-soft ring-2 ring-brand/30'
                    : 'border-emerald-100 bg-white hover:border-emerald-300 hover:bg-emerald-50/40'
                }`}
              >
                <UserAvatar avatarId={option.id} size="md" />
                <span className="truncate text-[10px] font-bold text-ink-secondary">
                  {option.label}
                </span>
                {isSelected ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand text-white"
                  >
                    <Check className="h-2.5 w-2.5" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Account Summary Card */}
        <section
          aria-label="Account summary"
          className="card-soft-solid rounded-3xl p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-bold text-ink">Account Status</h2>
            </div>
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                accountStatus === 'ACTIVE'
                  ? 'border-brand-border bg-brand-soft text-brand'
                  : 'border-danger-border bg-danger-bg text-danger-text'
              }`}
            >
              {accountStatus}
            </span>
          </div>

          {user ? (
            <dl className="mt-5 divide-y divide-border text-sm">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Account holder</dt>
                <dd className="font-semibold text-ink">{user.fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Email</dt>
                <dd className="truncate font-medium text-ink">{user.username}</dd>
              </div>
              {user.accountNumber ? (
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-ink-muted">Account number</dt>
                  <dd className="font-mono font-semibold text-ink tabular-nums">
                    {user.accountNumber}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-ink-muted">Member since</dt>
                <dd className="font-medium text-ink">{formatManilaDate(user.createdAt)}</dd>
              </div>
            </dl>
          ) : null}

          <p className="mt-4 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
            Changing your password automatically invalidates all other active tokens while keeping
            this browser session signed in.
          </p>
        </section>

        {/* Change Password Form */}
        <section
          aria-label="Change password"
          className="card-soft-solid rounded-3xl p-6"
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-ink-secondary">
              <Lock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">Change Password</h2>
              <p className="text-xs text-ink-muted">Minimum 8 characters required.</p>
            </div>
          </div>

          {passwordError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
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
                htmlFor="security-current-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Current password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="security-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    if (fieldErrors.currentPassword) {
                      setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.currentPassword)}
                  aria-describedby={
                    fieldErrors.currentPassword ? 'security-current-password-error' : undefined
                  }
                  className="block min-h-[44px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-3.5 pr-12 text-sm text-ink focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-slate-100 hover:text-ink"
                >
                  {showCurrent ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.currentPassword ? (
                <p
                  id="security-current-password-error"
                  className="mt-1.5 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.currentPassword}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="security-new-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                New password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="security-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={
                    fieldErrors.newPassword ? 'security-new-password-error' : undefined
                  }
                  className="block min-h-[44px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-3.5 pr-12 text-sm text-ink focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-slate-100 hover:text-ink"
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.newPassword ? (
                <p
                  id="security-new-password-error"
                  className="mt-1.5 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.newPassword}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="security-confirm-password"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Confirm new password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="security-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword ? 'security-confirm-password-error' : undefined
                  }
                  className="block min-h-[44px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-3.5 pr-12 text-sm text-ink focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-slate-100 hover:text-ink"
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.confirmPassword ? (
                <p
                  id="security-confirm-password-error"
                  className="mt-1.5 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.confirmPassword}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Updating password...' : 'Update Password'}</span>
            </button>
          </form>
        </section>
      </div>
        </div>
      ) : null}

      {/* Tab Panel: Report Issue */}
      {activeTab === 'report' ? (
        <div
          id="settings-panel-report"
          role="tabpanel"
          aria-labelledby="settings-tab-report"
        >
          <ReportProblemSection />
        </div>
      ) : null}

      {/* Tab Panel: Security Activity Logs */}
      {activeTab === 'logs' ? (
        <div
          id="settings-panel-logs"
          role="tabpanel"
          aria-labelledby="settings-tab-logs"
        >
          <section
            aria-label="Security activity logs"
            className="card-soft-solid overflow-hidden rounded-3xl"
          >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-brand" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-ink">Security Activity Logs</h2>
              <p className="text-xs text-ink-muted">Recent authentication and account events.</p>
            </div>
          </div>
        </div>

        {logsError ? (
          <div
            role="alert"
            className="m-5 flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-4 text-danger-text sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold">{logsError.message}</p>
                {logsError.wittyMessage ? (
                  <p className="mt-0.5 text-xs">{logsError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-3.5 text-xs font-semibold text-danger-text hover:bg-red-50"
            >
              Retry
            </button>
          </div>
        ) : logsLoading ? (
          <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading security logs">
            <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
          </div>
        ) : logs.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-ink-muted">
            No security events recorded yet.
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-surface text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">
                      Event
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      Timestamp (Manila)
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      IP Address
                    </th>
                    <th scope="col" className="px-6 py-3.5">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log) => {
                    const badge = EVENT_BADGES[log.eventType] ?? {
                      label: log.eventType,
                      className: 'border-border bg-slate-100 text-ink-secondary',
                    };
                    return (
                      <tr key={log.id} className="hover:bg-slate-50/80">
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs whitespace-nowrap text-ink-secondary">
                          {formatManilaDateTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-ink-muted tabular-nums">
                          {log.ipAddress || '—'}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-ink-secondary">
                          {log.details || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {logs.map((log) => {
                const badge = EVENT_BADGES[log.eventType] ?? {
                  label: log.eventType,
                  className: 'border-border bg-slate-100 text-ink-secondary',
                };
                return (
                  <li key={log.id} className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {log.ipAddress || '—'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-secondary">{log.details || '—'}</p>
                    <p className="text-[11px] text-ink-muted">
                      {formatManilaDateTime(log.createdAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
