import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { BaryaHero } from './BaryaMascot';
import { LimeDoodlePill, StampSticker } from './KabanKoStickers';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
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

/**
 * KabanKo v2.0 Auth Shell inspired by the bold #181818 + #D8FF54 + #C575F8 Action Hub.
 */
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
    <div className="flex min-h-screen flex-col bg-[#181818] text-white" data-surface="dark">
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <div className="rounded-full bg-[#FFFFFF] px-3 py-1.5 text-[#181818] shadow-xs">
          <Logo size="sm" badge={isAdmin ? 'gold' : 'mint'} />
        </div>

        <div className="flex items-center gap-2">
          {isAdmin ? (
            <span className="hidden items-center gap-1.5 rounded-full bg-[#C575F8] px-3 py-1 text-[11px] font-black tracking-wide text-[#181818] uppercase sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-[#181818]" aria-hidden="true" />
              <span>Admin Vault</span>
            </span>
          ) : null}
          <span className="rounded-full bg-[#D8FF54] px-2.5 py-1 font-mono text-[11px] font-black text-[#181818] tabular-nums">
            {APP_VERSION_LABEL}
          </span>
          <ThemeToggle compact />
        </div>
      </header>

      {/* Main Centered Split */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-5 pt-1 pb-8 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        {/* Dark Charcoal Neo-Brutalist Hero Column */}
        <section className="relative flex w-full max-w-md flex-col items-center text-center lg:w-[46%]">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-black tracking-widest uppercase ${
              isAdmin ? 'bg-[#C575F8] text-[#181818]' : 'bg-[#D8FF54] text-[#181818]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[#181818]" aria-hidden="true" />
            {eyebrow}
          </span>

          <h2 className="mt-4 text-4xl leading-[1.06] font-black tracking-[-0.03em] text-white sm:text-[3rem]">
            {heroHeading}
          </h2>
          <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#9E9EA7]">
            {heroSubtitle}
          </p>

          <div className="relative mt-2">
            <LimeDoodlePill
              label={isAdmin ? 'VAULT KEY' : 'TOP UP READY'}
              className="absolute bottom-8 -left-6 z-20 hidden sm:inline-flex"
            />
            <StampSticker
              lines={isAdmin ? ['AUDIT', 'EVERY', 'PESO'] : ['PESO', 'MEETS', 'PEOPLE']}
              className="absolute right-0 bottom-5 z-20 hidden sm:inline-flex"
            />
            <BaryaHero initialQuip={mascotQuip} badge={mascotBadge} />
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#232323] px-3 py-1.5 text-xs font-bold text-white">
              <Wallet className="h-3.5 w-3.5 text-[#D8FF54]" aria-hidden="true" />
              <span>PHP ready</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#232323] px-3 py-1.5 text-xs font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C575F8]" aria-hidden="true" />
              <span>vault locked</span>
            </span>
            {isAdmin ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C575F8] px-3 py-1.5 text-xs font-black text-[#181818]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>admin guard</span>
              </span>
            ) : null}
          </div>
        </section>

        {/* Crisp High-Contrast Auth Card Column */}
        <section className="animate-route-enter mt-6 w-full max-w-md lg:mt-0 lg:w-[48%]">
          <div className="rounded-[28px] border border-[#2d2d2d] bg-[#FFFFFF] p-6 text-[#181818] shadow-[0_24px_54px_-20px_rgba(0,0,0,0.65)] sm:p-7 dark:bg-[#232323] dark:text-white">
            {activeTab ? (
              <nav
                aria-label="Account access"
                className="mb-5 grid grid-cols-2 rounded-full bg-[#F5F5F7] p-1 dark:bg-[#181818]"
              >
                <Link
                  to="/login"
                  aria-current={activeTab === 'login' ? 'page' : undefined}
                  className={`btn-hover-soft inline-flex min-h-[38px] items-center justify-center rounded-full text-sm font-extrabold transition-all ${
                    activeTab === 'login'
                      ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                      : 'text-[#686870] hover:text-[#181818] dark:text-[#9E9EA7] dark:hover:text-white'
                  }`}
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  aria-current={activeTab === 'register' ? 'page' : undefined}
                  className={`btn-hover-soft inline-flex min-h-[38px] items-center justify-center rounded-full text-sm font-extrabold transition-all ${
                    activeTab === 'register'
                      ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                      : 'text-[#686870] hover:text-[#181818] dark:text-[#9E9EA7] dark:hover:text-white'
                  }`}
                >
                  Sign up
                </Link>
              </nav>
            ) : null}

            {children}
          </div>

          <p className="mt-3 text-center text-xs leading-relaxed text-[#9E9EA7]">
            {COPY.appName} {APP_VERSION_LABEL} &middot; {COPY.tagline} Philippine Peso (₱).
          </p>
        </section>
      </main>
    </div>
  );
}
