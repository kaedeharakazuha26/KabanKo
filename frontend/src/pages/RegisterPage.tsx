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
  Mail,
  Phone,
} from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { SessionLoadingScreen } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../lib/api';
import { COPY } from '../lib/copy';
import { copyToClipboard, formatPhp, normalizePhMobile } from '../lib/format';
import type { AuthResponse, ExtractedApiError } from '../types/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterFieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  password?: string;
  confirmPassword?: string;
}

function validateRegisterForm(values: {
  firstName: string;
  lastName: string;
  email: string;
  mobileNumber: string;
  password: string;
  confirmPassword: string;
}): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const firstName = values.firstName.trim();
  const lastName = values.lastName.trim();
  const email = values.email.trim();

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

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (email.length > 100) {
    errors.email = 'Email address must not exceed 100 characters.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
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

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function RegisterPage() {
  const { user, loading, register } = useAuth();
  const { showToast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
      email,
      mobileNumber,
      password,
      confirmPassword,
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
        email,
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
          email: extracted.fieldErrors.email ?? extracted.fieldErrors.username,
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
          Join <span className="font-serif-accent text-[#D8FF54]">{COPY.mascotName}&apos;s</span> club!
        </>
      }
      heroSubtitle="Use your email and Philippine mobile number as your KabanKo account, starting at ₱0.00."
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

          <div className="rounded-2xl border-2 border-[#181818]/15 bg-[#D8FF54]/30 p-5 dark:border-[#D8FF54]/30 dark:bg-[#D8FF54]/10">
            <p className="text-xs font-black tracking-wider text-ink uppercase">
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
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 text-xs font-bold text-ink shadow-xs transition-colors hover:bg-[#D8FF54] hover:text-[#181818]"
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

            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-ink-muted">Account holder</dt>
                <dd className="mt-0.5 font-semibold text-ink">{createdAuth.user.fullName}</dd>
              </div>
              <div className="text-right">
                <dt className="text-xs font-medium text-ink-muted">Starting balance</dt>
                <dd className="mt-0.5 font-bold text-ink tabular-nums">
                  {formatPhp(createdAuth.user.balance ?? 0)}
                </dd>
              </div>
            </dl>
          </div>

          <Link
            to="/dashboard"
            className="btn-kabanko-gradient inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black transition-all"
          >
            <span>Go to dashboard</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      ) : (
        <>
          <header className="space-y-1.5">
            <span className="inline-block rounded-full bg-[#C575F8] px-2.5 py-0.5 text-[10px] font-black tracking-widest text-[#181818] uppercase">
              New account
            </span>
            <h1 className="text-2xl font-black tracking-tight text-ink">
              Create your account
            </h1>
            <p className="text-sm text-ink-muted">
              Start with your email, PH mobile number, and ₱0.00.
            </p>
          </header>

          {formError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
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

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                  placeholder="Juan"
                  className="mt-1 block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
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
                  placeholder="Dela Cruz"
                  className="mt-1 block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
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
                htmlFor="register-email"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Email address
              </label>
              <div className="relative mt-1">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal"
                  aria-hidden="true"
                />
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clearFieldError('email');
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                  placeholder="you@example.com"
                  className="block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                />
              </div>
              {fieldErrors.email ? (
                <p
                  id="register-email-error"
                  className="mt-1 text-xs font-medium text-danger-text"
                >
                  {fieldErrors.email}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="register-mobile"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Mobile number
              </label>
              <div className="relative mt-1">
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
                  className="block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-3.5 font-mono text-sm text-ink tabular-nums placeholder:font-sans placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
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
                  Becomes your account number &amp; optional login ID (e.g. 09171234567).
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="register-password"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Password
                </label>
                <div className="relative mt-1">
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
                      fieldErrors.password ? 'register-password-error' : undefined
                    }
                    placeholder="Min 8 chars"
                    className="block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-11 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-emerald-100/70 hover:text-ink"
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
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="register-confirm-password"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Confirm password
                </label>
                <div className="relative mt-1">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal"
                    aria-hidden="true"
                  />
                  <input
                    id="register-confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      clearFieldError('confirmPassword');
                    }}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    aria-describedby={
                      fieldErrors.confirmPassword ? 'register-confirm-password-error' : undefined
                    }
                    placeholder="Re-enter"
                    className="block min-h-[44px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 py-2 pl-10 pr-11 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-brand focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-emerald-100/70 hover:text-ink"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.confirmPassword ? (
                  <p
                    id="register-confirm-password-error"
                    className="mt-1 text-xs font-medium text-danger-text"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-kabanko-gradient inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black transition-all active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              <span>{submitting ? 'Creating account...' : 'Create account'}</span>
              {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </button>
          </form>

          <footer className="mt-5 border-t border-border pt-4 text-sm text-ink-muted">
            Already have a vault?{' '}
            <Link
              to="/login"
              className="font-extrabold text-ink underline decoration-[#C575F8] decoration-2 underline-offset-4 hover:text-[#7e22ce] dark:text-white dark:hover:text-[#D8FF54]"
            >
              Sign in
            </Link>
          </footer>
        </>
      )}
    </AuthShell>
  );
}
