import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { SessionLoadingScreen } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, extractApiError, TOKEN_STORAGE_KEY } from '../lib/api';
import { COPY } from '../lib/copy';
import type { AuthResponse, ExtractedApiError } from '../types/api';

export function AdminLoginPage() {
  const { user, loading, updateToken } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<ExtractedApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});

  if (loading) {
    return <SessionLoadingScreen />;
  }

  if (user) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextFieldErrors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      nextFieldErrors.username = 'Username is required.';
    }
    if (!password) {
      nextFieldErrors.password = 'Password is required.';
    }

    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/login', {
        username: username.trim(),
        password,
      });

      if (data.user.role !== 'ADMIN') {
        try {
          await api.post('/auth/logout', undefined, {
            headers: {
              Authorization: `Bearer ${data.token}`,
            },
          });
        } catch {
          // Best-effort revocation; still reject client-side and clear token.
        } finally {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        }

        setFormError({
          message: COPY.adminCustomerRejected,
          wittyMessage: COPY.adminCustomerRejectedWitty,
          status: 403,
        });
        return;
      }

      updateToken(data.token, data.user);
      showToast(
        data.message || 'Admin login successful.',
        data.wittyMessage || COPY.adminWelcome,
        'success',
      );
      navigate('/admin', { replace: true });
    } catch (error) {
      const extracted = extractApiError(error);
      setFormError(extracted);
      if (extracted.fieldErrors) {
        setFieldErrors({
          username: extracted.fieldErrors.username,
          password: extracted.fieldErrors.password,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      variant="admin"
      eyebrow="Vault Control Center"
      heroHeading={
        <>
          Admin <span className="font-serif-accent text-[#C575F8]">vault.</span>
        </>
      }
      heroSubtitle="Monitor customers, balances, and every immutable peso movement across KabanKo."
      mascotQuip={COPY.baryaAdminLoginQuip}
      mascotBadge="Restricted"
    >
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C575F8] px-2.5 py-0.5 text-[10px] font-black tracking-widest text-[#181818] uppercase">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Restricted administrator access</span>
        </div>
        <h1 className="text-2xl font-black tracking-tight text-ink">Admin Portal</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Sign in with an administrator account to monitor users, balances, and platform
          transactions. Customer accounts are blocked here.
        </p>
      </header>

      {formError ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{formError.message}</p>
            {formError.wittyMessage ? (
              <p className="mt-0.5 text-xs leading-relaxed">{formError.wittyMessage}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="admin-username"
            className="block text-sm font-semibold text-ink-secondary"
          >
            Username
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-600"
              aria-hidden="true"
            />
            <input
              id="admin-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? 'admin-username-error' : undefined}
              placeholder="admin"
              className="block min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
            />
          </div>
          {fieldErrors.username ? (
            <p id="admin-username-error" className="mt-1.5 text-xs font-medium text-danger-text">
              {fieldErrors.username}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="admin-password"
            className="block text-sm font-semibold text-ink-secondary"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-600"
              aria-hidden="true"
            />
            <input
              id="admin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'admin-password-error' : undefined}
              placeholder="Enter admin password"
              className="block min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-12 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-emerald-100/70 hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="admin-password-error" className="mt-1.5 text-xs font-medium text-danger-text">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-kabanko-gold-gradient inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black transition-all active:scale-[0.99] disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>{submitting ? 'Verifying...' : 'Sign in to Admin Portal'}</span>
          {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </button>
      </form>

      {/* Dev / Testing Admin Credentials */}
      {import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true' ? (
        <div className="mt-5 rounded-2xl border border-border bg-surface p-3.5">
          <p className="text-[10px] font-black tracking-widest text-ink-muted uppercase">
            Demo admin account (dev)
          </p>
          <button
            type="button"
            onClick={() => {
              setUsername('admin');
              setPassword('Admin@1234');
              setFieldErrors({});
              setFormError(null);
            }}
            className="mt-2 flex w-full flex-col items-start rounded-xl border border-border bg-surface-elevated px-3 py-2 text-left transition-colors hover:border-[#C575F8] hover:bg-[#C575F8]/20"
          >
            <span className="text-xs font-bold text-ink">KabanKo Admin</span>
            <span className="font-mono text-[11px] text-ink-muted">admin / Admin@1234</span>
          </button>
        </div>
      ) : null}

      <footer className="mt-6 border-t border-border pt-5">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-ink underline decoration-[#D8FF54] decoration-2 underline-offset-4 hover:opacity-80 dark:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Customer login</span>
        </Link>
      </footer>
    </AuthShell>
  );
}
