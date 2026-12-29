import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallAppCard } from '../components/InstallAppCard';
import { OfflineBanner } from '../components/OfflineBanner';
import { ToastContainer } from '../components/ToastContainer';
import { ToastProvider } from '../context/ToastContext';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('PWA Install & Offline UX', () => {
  it('installAppCard_showsInstallButton_andTriggersDeferredPrompt', async () => {
    const user = userEvent.setup();
    const promptFn = vi.fn().mockResolvedValue(undefined);

    render(
      <ToastProvider>
        <InstallAppCard variant="customer" />
        <ToastContainer />
      </ToastProvider>,
    );

    const fakeEvent = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted'; platform: string }>;
    };
    fakeEvent.prompt = promptFn;
    fakeEvent.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(fakeEvent);
    });

    const installBtn = await screen.findByRole('button', { name: /install app/i });
    await user.click(installBtn);

    expect(promptFn).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/^installed$/i)).toBeInTheDocument();
  });

  it('offlineBanner_togglesVisibilityWithOnlineOfflineEvents', () => {
    render(<OfflineBanner />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(/offline/i);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
