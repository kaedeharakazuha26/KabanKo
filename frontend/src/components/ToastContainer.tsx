import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast, type ToastVariant } from '../context/ToastContext';

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    container: string;
    iconClass: string;
    titleClass: string;
    wittyClass: string;
    closeClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    container: 'bg-brand-soft border-brand-border',
    iconClass: 'text-brand',
    titleClass: 'text-brand-deep',
    wittyClass: 'text-brand',
    closeClass: 'text-brand hover:bg-emerald-100',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-danger-bg border-danger-border',
    iconClass: 'text-danger',
    titleClass: 'text-danger-text',
    wittyClass: 'text-danger-text',
    closeClass: 'text-danger-text hover:bg-red-100',
    Icon: AlertCircle,
  },
  info: {
    container: 'bg-surface-card border-border',
    iconClass: 'text-ink-secondary',
    titleClass: 'text-ink',
    wittyClass: 'text-ink-muted',
    closeClass: 'text-ink-muted hover:bg-slate-100',
    Icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-4 top-4 z-50 flex flex-col gap-2.5 md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-full md:max-w-sm"
    >
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        const Icon = style.Icon;
        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`animate-toast-enter pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-md ${style.container}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconClass}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold leading-snug ${style.titleClass}`}>
                {toast.title}
              </p>
              {toast.wittyMessage ? (
                <p className={`mt-0.5 text-xs leading-relaxed ${style.wittyClass}`}>
                  {toast.wittyMessage}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors ${style.closeClass}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
