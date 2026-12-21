import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { Logo } from '../components/Logo';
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
    return <SessionLoadingScreen dark />;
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
      showToast(data.message || 'Admin login successful.', data.wittyMessage || COPY.adminWelcome, 'success');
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
    <main
      data-surface="dark"
      className="flex min-h-screen flex-col items-center justify-center bg-surface-dark px-5 py-10 text-white"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Logo inverted showTagline size="md" />
        </div>

        <section className="rounded-2xl border border-slate-700 bg-surface-dark-card p-6 shadow-xl sm:p-8">
          <header className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent-bright">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Restricted administrator access</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">Admin Portal</h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Sign in with an administrator account to monitor users, balances, and platform
              transactions. Customer accounts are blocked here.
            </p>
          </header>

          {formError ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 rounded-lg border border-red-400 bg-red-950 px-4 py-3 text-red-100"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{formError.message}</p>
                {formError.wittyMessage ? (
                  <p className="mt-0.5 text-xs text-red-200">{formError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-sm font-semibold text-slate-200"
              >
                Username
              </label>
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
                className="mt-1.5 block min-h-[44px] w-full rounded-lg border border-slate-500 bg-surface-dark px-3.5 text-sm text-white placeholder:text-slate-400 transition-colors focus:border-accent-bright"
              />
              {fieldErrors.username ? (
                <p id="admin-username-error" className="mt-1.5 text-xs font-medium text-red-300">
                  {fieldErrors.username}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-semibold text-slate-200"
              >
                Password
              </label>
              <div className="relative mt-1.5">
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
                  className="block min-h-[44px] w-full rounded-lg border border-slate-500 bg-surface-dark py-2 pl-3.5 pr-12 text-sm text-white placeholder:text-slate-400 transition-colors focus:border-accent-bright"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p id="admin-password-error" className="mt-1.5 text-xs font-medium text-red-300">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-slate-950 transition-colors hover:bg-accent-bright active:bg-emerald-500 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Verifying...' : 'Sign in to Admin Portal'}</span>
            </button>
          </form>

          <footer className="mt-6 border-t border-slate-700 pt-5">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-300 underline-offset-4 hover:text-white hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Customer login</span>
            </Link>
          </footer>
        </section>
      </div>
    </main>
  );
}
