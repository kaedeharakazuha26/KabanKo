import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Shield, User } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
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
    <AuthShell
      eyebrow="Welcome to your kaban"
      heroHeading={
        <>
          Hi, I&apos;m <span className="text-kabanko-gradient">{COPY.mascotName}!</span>
        </>
      }
      heroSubtitle="A pocket-sized peso guardian who keeps your imaginary wealth cozy, locked, and properly audited."
      activeTab="login"
    >
      <header className="space-y-1.5">
        <span className="inline-block rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-brand uppercase">
          Nice to see you
        </span>
        <h1 className="text-2xl font-black tracking-tight text-ink">Sign in</h1>
        <p className="text-sm text-ink-muted">
          Enter your username and password to open your kaban.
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
            htmlFor="login-username"
            className="block text-sm font-semibold text-ink-secondary"
          >
            Username
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal"
              aria-hidden="true"
            />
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
              className="block min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
            />
          </div>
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
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal"
              aria-hidden="true"
            />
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
            <p id="login-password-error" className="mt-1.5 text-xs font-medium text-danger-text">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-kabanko-gradient inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
          {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </button>
      </form>

      {/* Dev / Testing Demo Credentials */}
      {import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_CREDENTIALS === 'true' ? (
        <div className="mt-5 rounded-2xl border border-emerald-200/75 bg-emerald-50/55 p-3.5">
          <p className="text-[10px] font-extrabold tracking-widest text-brand uppercase">
            Demo test accounts (dev)
          </p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setUsername('juan');
                setPassword('Juan@1234');
                setFieldErrors({});
                setFormError(null);
              }}
              className="flex flex-col items-start rounded-xl border border-emerald-200 bg-white px-3 py-2 text-left transition-colors hover:border-brand hover:bg-emerald-50"
            >
              <span className="text-xs font-bold text-ink">Juan Dela Cruz</span>
              <span className="font-mono text-[11px] text-ink-muted">juan / Juan@1234</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setUsername('maria');
                setPassword('Maria@1234');
                setFieldErrors({});
                setFormError(null);
              }}
              className="flex flex-col items-start rounded-xl border border-emerald-200 bg-white px-3 py-2 text-left transition-colors hover:border-brand hover:bg-emerald-50"
            >
              <span className="text-xs font-bold text-ink">Maria Santos</span>
              <span className="font-mono text-[11px] text-ink-muted">maria / Maria@1234</span>
            </button>
          </div>
        </div>
      ) : null}

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-emerald-100 pt-5 text-sm">
        <p className="text-ink-muted">
          New to {COPY.appName}?{' '}
          <Link
            to="/register"
            className="font-bold text-brand underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
        <Link
          to="/admin/login"
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/80 px-3 py-1 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-100"
        >
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Admin portal</span>
        </Link>
      </footer>
    </AuthShell>
  );
}
