import { CheckCircle2, Download, Share, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { useToast } from '../context/ToastContext';

interface InstallAppCardProps {
  variant?: 'customer' | 'admin';
}

export function InstallAppCard({ variant = 'customer' }: InstallAppCardProps) {
  const { canPrompt, isInstalled, isIosSafari, installing, promptInstall } = usePwaInstall();
  const { showToast } = useToast();

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      showToast('KabanKo installed!', 'Launch it anytime from your home screen.', 'success');
    }
  };

  return (
    <section
      aria-label="Install app"
      className={`${variant === 'admin' ? 'lucent-card' : 'card-soft-solid'} rounded-3xl p-5 sm:p-6`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0c2e22] text-[#d9f970] shadow-xs dark:bg-[#d9f970] dark:text-[#0c2e22]">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-ink">Install KabanKo App</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isInstalled
                ? 'Installed on this device in full-screen standalone mode.'
                : isIosSafari
                  ? 'On iPhone/iPad Safari, tap Share and choose "Add to Home Screen".'
                  : 'Open in Chrome (Android) or Edge/Chrome (PC) to install to your home screen & app drawer.'}
            </p>
            {!isInstalled && !isIosSafari ? (
              <p className="mt-1 text-[11px] text-ink-subtle">
                Avoid in-app browsers (Messenger/Facebook). On Android, allow ~10 seconds for the
                app icon to appear in your app drawer.
              </p>
            ) : null}
          </div>
        </div>

        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-brand-soft px-3.5 py-1.5 text-xs font-extrabold text-brand">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Installed</span>
          </span>
        ) : canPrompt ? (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstall()}
            className={`${
              variant === 'admin' ? 'glass-admin-pill-active' : 'btn-kabanko-gradient'
            } inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-xs font-extrabold disabled:opacity-60`}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{installing ? 'Installing...' : 'Install App'}</span>
          </button>
        ) : isIosSafari ? (
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-ink-secondary">
            <Share className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>Share &rarr; Add to Home Screen</span>
          </span>
        ) : (
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-muted">
            <Download className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>Use browser menu &rarr; Install</span>
          </span>
        )}
      </div>
    </section>
  );
}
