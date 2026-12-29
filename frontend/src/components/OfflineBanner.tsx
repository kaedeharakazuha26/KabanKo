import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Displays a compact floating pill banner whenever the device loses network connectivity.
 * Static app shell stays loaded via the service worker, while live API requests wait for internet.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const handleOffline = () => setOffline(true);
    const handleOnline = () => setOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!offline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 top-3 z-[90] mx-auto flex w-fit max-w-md items-center gap-2 rounded-full border border-amber-300/70 bg-[#0c2e22]/95 px-4 py-2 text-xs font-bold text-[#f7f7f5] shadow-lg backdrop-blur-md"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#f1dc59]" aria-hidden="true" />
      <span>You&rsquo;re offline &mdash; reconnect to check live balances or send funds.</span>
    </div>
  );
}
