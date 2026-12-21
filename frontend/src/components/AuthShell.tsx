import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { BaryaHero } from './BaryaMascot';
import { Logo } from './Logo';
import { COPY } from '../lib/copy';
import { APP_VERSION_LABEL } from '../lib/version';

interface AuthShellProps {
  eyebrow: string;
  heroHeading: ReactNode;
  heroSubtitle: string;
  mascotQuip?: string;
  mascotBadge?: string;
  variant?: 'customer' | 'admin';
  activeTab?: 'login' | 'register';
  children: ReactNode;
}

export function AuthShell({
  eyebrow,
  heroHeading,
  heroSubtitle,
  mascotQuip,
  mascotBadge,
  variant = 'customer',
  activeTab,
  children,
}: AuthShellProps) {
  const isAdmin = variant === 'admin';

  return (
    <div
      className={`min-h-screen text-ink ${
        isAdmin ? 'bg-kabanko-admin-mesh' : 'bg-kabanko-mesh'
      }`}
    >
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Logo showTagline size="sm" badge={isAdmin ? 'gold' : 'mint'} />

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/85 px-3 py-1 text-xs font-semibold text-ink-secondary shadow-xs sm:inline-flex">
            <span
              className={`h-2 w-2 rounded-full ${isAdmin ? 'bg-amber-500' : 'bg-emerald-500'}`}
              aria-hidden="true"
            />
            <span>{isAdmin ? 'admin vault' : 'simulation mode'}</span>
          </span>
          <span className="rounded-full border border-emerald-200/80 bg-white/85 px-2.5 py-1 font-mono text-[11px] font-bold text-brand shadow-xs tabular-nums">
            {APP_VERSION_LABEL}
          </span>
        </div>
      </header>

      {/* Main Centered Layout inspired by MochiBot reference */}
      <main className="mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-2 pb-12 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:pt-6">
        {/* Mascot Hero Column */}
        <section className="flex w-full max-w-md flex-col items-center text-center lg:w-[46%] lg:items-center">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-extrabold tracking-widest uppercase shadow-xs ${
              isAdmin
                ? 'border-amber-200 bg-white/90 text-amber-800'
                : 'border-emerald-200/90 bg-white/90 text-brand'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isAdmin ? 'bg-amber-500' : 'bg-emerald-500'}`}
              aria-hidden="true"
            />
            {eyebrow}
          </span>

          <h2 className="mt-4 text-4xl font-black tracking-tight text-ink sm:text-5xl">
            {heroHeading}
          </h2>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-muted sm:text-[15px]">
            {heroSubtitle}
          </p>

          <div className="mt-4">
            <BaryaHero initialQuip={mascotQuip} badge={mascotBadge} />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-ink-secondary shadow-xs">
              <Wallet className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>PHP ready</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-ink-secondary shadow-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              <span>vault locked</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>{isAdmin ? 'admin guard' : 'pure simulation'}</span>
            </span>
          </div>
        </section>

        {/* Auth Card Column */}
        <section className="mt-8 w-full max-w-md lg:mt-0 lg:w-[48%]">
          <div className="card-soft-solid rounded-3xl p-6 sm:p-8">
            {activeTab ? (
              <nav
                aria-label="Account access"
                className="mb-6 grid grid-cols-2 rounded-full border border-emerald-100 bg-emerald-50/75 p-1"
              >
                <Link
                  to="/login"
                  aria-current={activeTab === 'login' ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-full text-sm font-bold transition-all ${
                    activeTab === 'login'
                      ? 'bg-white text-brand shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  aria-current={activeTab === 'register' ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-full text-sm font-bold transition-all ${
                    activeTab === 'register'
                      ? 'bg-white text-brand shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Sign up
                </Link>
              </nav>
            ) : null}

            {children}
          </div>

          <p className="mt-5 text-center text-xs leading-relaxed text-ink-muted">
            {COPY.appName} {APP_VERSION_LABEL} &middot; Educational banking simulation in Philippine
            Peso (₱). No real money moves here.
          </p>
        </section>
      </main>
    </div>
  );
}
