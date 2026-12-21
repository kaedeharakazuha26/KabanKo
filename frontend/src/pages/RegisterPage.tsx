import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Phone,
  User,
} from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { SessionLoadingScreen } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../lib/api';
import { COPY } from '../lib/copy';
import { copyToClipboard, formatPhp, normalizePhMobile } from '../lib/format';
import type { AuthResponse, ExtractedApiError } from '../types/api';

const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;

interface RegisterFieldErrors {
  firstName?: string;
  lastName?: string;
  username?: string;
  mobileNumber?: string;
  password?: string;
}

function validateRegisterForm(values: {
  firstName: string;
  lastName: string;
  username: string;
  mobileNumber: string;
  password: string;
}): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const username = values.username.trim();

  if (!firstName) {
    errors.firstName = 'First name is required.';
  } else if (firstName.length > 100) {
    errors.firstName = 'First name must not exceed 100 characters.';
  }

  if (!lastName) {
    errors.lastName = 'Last name is required.';
  } else if (lastName.length > 100) {
    errors.lastName = 'Last name must not exceed 100 characters.';
  }

  if (!username) {
    errors.username = 'Username is required.';
  } else if (username.length < 3 || username.length > 50) {
    errors.username = 'Username must be between 3 and 50 characters.';
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.username = 'Username may only contain letters, numbers, dots, underscores, and hyphens.';
  }

  const mobileCheck = normalizePhMobile(values.mobileNumber);
  if (!mobileCheck.valid) {
    errors.mobileNumber = mobileCheck.error;
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (values.password.length > 100) {
    errors.password = 'Password must not exceed 100 characters.';
  }

  return errors;
}

export function RegisterPage() {
  const { user, loading, register } = useAuth();
  const { showToast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<ExtractedApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [createdAuth, setCreatedAuth] = useState<AuthResponse | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);

  if (loading) {
    return <SessionLoadingScreen />;
  }

  if (user && !createdAuth && !submitting) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  }

  const clearFieldError = (field: keyof RegisterFieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const validationErrors = validateRegisterForm({
      firstName,
      lastName,
      username,
      mobileNumber,
      password,
    });
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const normalizedMobile = normalizePhMobile(mobileNumber).normalized ?? mobileNumber.trim();

    setSubmitting(true);
    try {
      const response = await register({
        firstName,
        lastName,
        username,
        mobileNumber: normalizedMobile,
        password,
      });
      setCreatedAuth(response);
      showToast(
        response.message || 'Account registered successfully.',
        response.wittyMessage || COPY.registerSuccess,
        'success',
      );
    } catch (error) {
      const extracted = extractApiError(error);
      setFormError(extracted);
      if (extracted.fieldErrors) {
        setFieldErrors({
          firstName: extracted.fieldErrors.firstName,
          lastName: extracted.fieldErrors.lastName,
          username: extracted.fieldErrors.username,
          mobileNumber: extracted.fieldErrors.mobileNumber,
          password: extracted.fieldErrors.password,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = async () => {
    const accountNumber = createdAuth?.user.accountNumber;
    if (!accountNumber) return;
    const ok = await copyToClipboard(accountNumber);
    if (ok) {
      setCopiedAccount(true);
      showToast('Account number copied', accountNumber, 'info');
      setTimeout(() => setCopiedAccount(false), 2000);
    } else {
      showToast('Could not copy automatically', 'Select and copy the account number manually.', 'error');
    }
  };

  return (
    <AuthShell
      eyebrow="Open your own vault"
      heroHeading={
        <>
          Join <span className="text-kabanko-gradient">{COPY.mascotName}&apos;s</span> club!
        </>
      }
      heroSubtitle="Use your Philippine mobile number as your KabanKo account number, starting at ₱0.00."
      mascotQuip="Fresh vault, zero balance, unlimited bragging rights."
      activeTab="register"
    >
      {createdAuth ? (
        <section aria-live="polite" className="space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-7 w-7 shrink-0 text-brand"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-2xl font-black tracking-tight text-ink">
                Your vault is ready
              </h1>
              <p className="mt-1 text-sm font-semibold text-brand">
                {createdAuth.wittyMessage || COPY.registerSuccess}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 p-5">
            <p className="text-xs font-bold tracking-wider text-brand-deep uppercase">
              Mobile / Account number
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="font-mono text-xl font-bold tracking-wide text-ink tabular-nums">
                {createdAuth.user.accountNumber ?? 'Pending'}
              </span>
              {createdAuth.user.accountNumber ? (
                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-brand shadow-xs transition-colors hover:bg-emerald-50"
                >
                  {copiedAccount ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              ) : null}
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-emerald-200/80 pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-brand-deep">Account holder</dt>
                <dd className="mt-0.5 font-semibold text-ink">{createdAuth.user.fullName}</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs font-medium text-brand-deep">Starting balance</dt>
                <dd className="mt-0.5 font-bold text-ink tabular-nums">
                  {formatPhp(createdAuth.user.balance ?? 0)}
                </dd>
              </div>
            </dl>
          </div>

          <Link
            to="/dashboard"
            className="btn-kabanko-gradient inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-white transition-all"
          >
            <span>Go to dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <>
          <header className="space-y-1.5">
            <span className="inline-block rounded-full bg-gold-soft px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-amber-800 uppercase">
              New account
            </span>
            <h1 className="text-2xl font-black tracking-tight text-ink">
              Create your account
            </h1>
            <p className="text-sm text-ink-muted">
              Start with a clean slate, a unique account number, and ₱0.00.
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

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="register-first-name"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  First name
                </label>
                <input
                  id="register-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(event) => {
                    setFirstName(event.target.value);
                    clearFieldError('firstName');
                  }}
                  aria-invalid={Boolean(fieldErrors.firstName)}
                  aria-describedby={
                    fieldErrors.firstName ? 'register-first-name-error' : undefined
                  }
                  placeholder="Your first name"
                  className="mt-1.5 block min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                />
                {fieldErrors.firstName ? (
                  <p
                    id="register-first-name-error"
                    className="mt-1 text-xs font-medium text-danger-text"
                  >
                    {fieldErrors.firstName}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="register-last-name"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Last name
                </label>
                <input
                  id="register-last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(event) => {
                    setLastName(event.target.value);
                    clearFieldError('lastName');
                  }}
                  aria-invalid={Boolean(fieldErrors.lastName)}
                  aria-describedby={
                    fieldErrors.lastName ? 'register-last-name-error' : undefined
                  }
                  placeholder="Your last name"
                  className="mt-1.5 block min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                />
                {fieldErrors.lastName ? (
                  <p
                    id="register-last-name-error"
                    className="mt-1 text-xs font-medium text-danger-text"
                  >
                    {fieldErrors.lastName}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="register-username"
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
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    clearFieldError('username');
                  }}
                  aria-invalid={Boolean(fieldErrors.username)}
                  aria-describedby={
                    fieldErrors.username ? 'register-username-error' : 'register-username-hint'
                  }
                  placeholder="choose.a.username"
                  className="block min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                />
              </div>
              {fieldErrors.username ? (
                <p
                  id="register-username-error"
                  className="mt-1 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.username}
                </p>
              ) : (
                <p id="register-username-hint" className="mt-1 text-xs text-ink-subtle">
                  3 to 50 characters: letters, numbers, dots, underscores, or hyphens.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="register-mobile"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Mobile number
              </label>
              <div className="relative mt-1.5">
                <Phone
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal"
                  aria-hidden="true"
                />
                <input
                  id="register-mobile"
                  name="mobileNumber"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={mobileNumber}
                  onChange={(event) => {
                    setMobileNumber(event.target.value);
                    clearFieldError('mobileNumber');
                  }}
                  aria-invalid={Boolean(fieldErrors.mobileNumber)}
                  aria-describedby={
                    fieldErrors.mobileNumber ? 'register-mobile-error' : 'register-mobile-hint'
                  }
                  placeholder="0917 123 4567"
                  className="block min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 font-mono text-sm text-ink tabular-nums placeholder:font-sans placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                />
              </div>
              {fieldErrors.mobileNumber ? (
                <p
                  id="register-mobile-error"
                  className="mt-1 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.mobileNumber}
                </p>
              ) : (
                <p id="register-mobile-hint" className="mt-1 text-xs text-ink-subtle">
                  PH mobile number — this becomes your account number (e.g. 09171234567).
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="register-password"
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
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearFieldError('password');
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password ? 'register-password-error' : 'register-password-hint'
                  }
                  placeholder="At least 8 characters"
                  className="block min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-12 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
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
                <p
                  id="register-password-error"
                  className="mt-1 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.password}
                </p>
              ) : (
                <p id="register-password-hint" className="mt-1 text-xs text-ink-subtle">
                  Minimum 8 characters. Keep it safer than your birthday.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-kabanko-gradient inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-white transition-all active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Creating account...' : 'Create account'}</span>
              {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </button>
          </form>

          <footer className="mt-6 border-t border-emerald-100 pt-5 text-sm text-ink-muted">
            Already have a vault?{' '}
            <Link
              to="/login"
              className="font-bold text-brand underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </footer>
        </>
      )}
    </AuthShell>
  );
}
