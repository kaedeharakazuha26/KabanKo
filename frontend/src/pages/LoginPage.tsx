import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2, Shield } from 'lucide-react';
import { Logo } from '../components/Logo';
import { SessionLoadingScreen } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../lib/api';
import { COPY } from '../lib/copy';
import type { ExtractedApiError } from '../types/api';

export function LoginPage() {
  const { user, loading, login } = useAuth();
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
      const response = await login(username, password);
      showToast(response.message || 'Login successful.', response.wittyMessage, 'success');
      navigate(response.user.role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true });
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
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)]">
      <aside className="hidden bg-brand text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div>
          <Logo inverted showTagline size="lg" />
        </div>

        <div className="my-auto max-w-md space-y-8 py-12">
          <div className="space-y-3">
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight xl:text-4xl">
              Your peso vault, minus the stiff banking jargon.
            </h2>
            <p className="text-base leading-relaxed text-emerald-100">
              Practice deposits, instant transfers, and transaction audits in one PHP banking
              simulator built with locked ledger rules.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-700 bg-brand-deep p-6">
            <div className="flex items-baseline justify-between gap-4 border-b border-emerald-800 pb-4">
              <div>
                <p className="text-xs font-semibold text-emerald-200">Sample account format</p>
                <p className="mt-1 font-mono text-lg font-semibold tracking-wide text-white tabular-nums">
                  KBK-XXXX-XXXX
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-emerald-200">Starting balance</p>
                <p className="mt-1 text-lg font-bold text-accent-bright tabular-nums">₱0.00</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-emerald-100">
              <li>Instant simulated PHP cash-in with unique reference numbers</li>
              <li>Recipient lookup confirmation before every fund transfer</li>
              <li>Append-only transaction ledger and BCrypt-protected passwords</li>
            </ul>
          </div>
        </div>

        <p className="text-xs text-emerald-200">
          {COPY.appName} simulation environment. Philippine Peso (₱) only. No real money moves here.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-8 sm:px-10 lg:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo showTagline size="md" />
          </div>

          <div className="rounded-2xl border border-border bg-surface-card p-6 shadow-sm sm:p-8">
            <header className="space-y-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink">Sign in</h1>
              <p className="text-sm text-ink-muted">
                Enter your username and password to open your kaban.
              </p>
            </header>

            {formError ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-3 rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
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
                  htmlFor="login-username"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Username
                </label>
                <input
                  id="login-username"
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
                  aria-describedby={fieldErrors.username ? 'login-username-error' : undefined}
                  placeholder="your.username"
                  className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-border-control bg-surface-card px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand"
                />
                {fieldErrors.username ? (
                  <p id="login-username-error" className="mt-1.5 text-xs font-medium text-danger-text">
                    {fieldErrors.username}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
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
                    aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                    placeholder="Enter your password"
                    className="block min-h-[44px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-3.5 pr-12 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p id="login-password-error" className="mt-1.5 text-xs font-medium text-danger-text">
                    {fieldErrors.password}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover active:bg-brand-deep disabled:opacity-60"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
              </button>
            </form>

            <footer className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
              <p className="text-ink-muted">
                New to {COPY.appName}?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-brand underline-offset-4 hover:underline"
                >
                  Create an account
                </Link>
              </p>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted underline-offset-4 hover:text-ink hover:underline"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin portal</span>
              </Link>
            </footer>
          </div>
        </div>
      </main>
    </div>
  );
}
