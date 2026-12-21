import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { ConfirmModal } from '../components/ConfirmModal';
import { ToastContainer } from '../components/ToastContainer';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { api, TOKEN_STORAGE_KEY } from '../lib/api';
import { formatManilaDate, formatManilaDateTime, formatPhp } from '../lib/format';
import type { AuthResponse, UserProfileDto } from '../types/api';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function AuthProbe({ newerUser }: { newerUser?: UserProfileDto }) {
  const { user, token, loading, logout, updateToken, refreshUser } = useAuth();
  return (
    <div>
      <span data-testid="auth-user">{user?.username ?? 'NONE'}</span>
      <span data-testid="auth-token">{token ?? 'NONE'}</span>
      <span data-testid="auth-loading">{String(loading)}</span>
      <button type="button" onClick={() => void logout()}>
        Logout
      </button>
      <button
        type="button"
        onClick={() => updateToken('newer-jwt', newerUser)}
      >
        Rotate Token
      </button>
      <button type="button" onClick={() => void refreshUser()}>
        Refresh
      </button>
    </div>
  );
}

function makeCustomer(overrides: Partial<UserProfileDto> = {}): UserProfileDto {
  return {
    id: 1,
    username: 'juandelacruz',
    firstName: 'Juan',
    lastName: 'Dela Cruz',
    fullName: 'Juan Dela Cruz',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    accountNumber: '09171234567',
    balance: '1250.00',
    accountStatus: 'ACTIVE',
    avatarId: 'ocean',
    createdAt: '2026-12-21T02:00:00Z',
    ...overrides,
  };
}

function makeAxiosError(status: number, data: Record<string, unknown>, url: string): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError(
    `Request failed with status code ${status}`,
    AxiosError.ERR_BAD_REQUEST,
    { headers, url },
    {},
    {
      data,
      status,
      statusText: status === 401 ? 'Unauthorized' : 'Bad Request',
      headers,
      config: { headers, url },
    },
  );
}

function renderApp(initialEntries: string[]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <ToastContainer />
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Task 5: Frontend Foundation & Auth Flows', () => {
  it('loginPage_submitsCredentials_showsWittyToast_andRoutesCustomerToDashboard', async () => {
    const user = userEvent.setup();
    const authResponse: AuthResponse = {
      token: 'jwt-customer-token',
      tokenType: 'Bearer',
      user: makeCustomer({ username: 'juan@kabanko.ph' }),
      message: 'Login successful.',
      wittyMessage: 'Welcome back, millionaire!',
    };
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({ data: authResponse });

    renderApp(['/login']);

    await user.type(screen.getByLabelText(/email or mobile number/i), 'juan@kabanko.ph');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret@123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/login', {
        username: 'juan@kabanko.ph',
        password: 'Secret@123',
      });
    });

    expect(localStorage.getItem('kabanko_token')).toBe('jwt-customer-token');
    expect(await screen.findByText('Welcome back, millionaire!')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByText('09171234567')).toBeInTheDocument();
  });

  it('loginPage_wrongPassword_showsClearErrorAndWittyMessage', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'post').mockRejectedValueOnce(
      makeAxiosError(
        401,
        {
          timestamp: '2026-12-21T02:00:00Z',
          status: 401,
          error: 'Unauthorized',
          message: 'Invalid username or password.',
          wittyMessage: "Nice try. That's not your password.",
        },
        '/auth/login',
      ),
    );

    renderApp(['/login']);

    await user.type(screen.getByLabelText(/email or mobile number/i), 'juan@kabanko.ph');
    await user.type(screen.getByLabelText(/^password$/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid username or password.');
    expect(alert).toHaveTextContent("Nice try. That's not your password.");
    expect(localStorage.getItem('kabanko_token')).toBeNull();
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('registerPage_validatesMobileAndPassword_andDisplaysNormalizedMobileAccountNumber', async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        token: 'jwt-new-customer',
        tokenType: 'Bearer',
        user: makeCustomer({
          id: 9,
          username: 'maria.santos@example.com',
          firstName: 'Maria',
          lastName: 'Santos',
          fullName: 'Maria Santos',
          accountNumber: '09175550199',
          balance: '0.00',
        }),
        message: 'Account registered successfully.',
        wittyMessage: "Congratulations! You're officially broke with us.",
      } satisfies AuthResponse,
    });

    renderApp(['/register']);

    await user.type(screen.getByLabelText(/first name/i), 'Maria');
    await user.type(screen.getByLabelText(/last name/i), 'Santos');
    await user.type(screen.getByLabelText(/email address/i), 'maria.santos@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/mobile number is required/i)).toBeInTheDocument();
    expect(await screen.findByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    const mobileInput = screen.getByLabelText(/mobile number/i);
    await user.type(mobileInput, '12345');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/enter a valid philippine mobile number/i),
    ).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.clear(mobileInput);
    await user.type(mobileInput, '+63 917-555-0199');
    const passwordInput = screen.getByLabelText(/^password$/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'StrongPass123');
    const confirmPasswordInput = screen.getByLabelText(/^confirm password$/i);
    await user.type(confirmPasswordInput, 'WrongConfirm123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.clear(confirmPasswordInput);
    await user.type(confirmPasswordInput, 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/register', {
        firstName: 'Maria',
        lastName: 'Santos',
        email: 'maria.santos@example.com',
        mobileNumber: '09175550199',
        password: 'StrongPass123',
      });
    });

    const main = screen.getByRole('main');
    expect(await within(main).findByText('09175550199')).toBeInTheDocument();
    expect(
      within(main).getByText("Congratulations! You're officially broke with us."),
    ).toBeInTheDocument();
    expect(within(main).getByText(formatPhp(0))).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /go to dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });

  it('adminLoginPage_rejectsCustomerRoleLogin_withClearMessage', async () => {
    const user = userEvent.setup();
    const postSpy = vi
      .spyOn(api, 'post')
      .mockResolvedValueOnce({
        data: {
          token: 'jwt-customer-sneaky',
          tokenType: 'Bearer',
          user: makeCustomer(),
          message: 'Login successful.',
          wittyMessage: 'Welcome back, millionaire!',
        } satisfies AuthResponse,
      })
      .mockResolvedValueOnce({
        data: {
          message: 'Logged out successfully.',
          wittyMessage: 'Leaving already? Your money will miss you.',
        },
      });

    renderApp(['/admin/login']);

    await user.type(screen.getByLabelText(/username/i), 'juandelacruz');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret@123');
    await user.click(screen.getByRole('button', { name: /sign in to admin portal/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'This portal is for administrators only. Customers should use the regular login.',
    );

    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      '/auth/logout',
      undefined,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-customer-sneaky',
        }),
      }),
    );
    expect(localStorage.getItem('kabanko_token')).toBeNull();
    expect(screen.getByRole('heading', { name: /admin portal/i })).toBeInTheDocument();
  });

  it('protectedRoute_redirectsUnauthenticatedUsersToLogin', async () => {
    const first = renderApp(['/dashboard']);
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    first.unmount();

    renderApp(['/admin/users']);
    expect(await screen.findByRole('heading', { name: /admin portal/i })).toBeInTheDocument();
  });

  it('protectedRoute_redirectsWrongRoleToProperHome', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt');
    vi.spyOn(api, 'get').mockResolvedValueOnce({ data: makeCustomer() });

    const customerAttempt = renderApp(['/admin']);
    expect(await screen.findByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
    customerAttempt.unmount();

    localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt');
    vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: makeCustomer({
        id: 2,
        username: 'admin',
        fullName: 'Vault Admin',
        role: 'ADMIN',
        accountNumber: null,
        balance: null,
        accountStatus: null,
      }),
    });

    renderApp(['/dashboard']);
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('api_401Interceptor_ignoresAuthLogin_andClearsTokenOnProtectedEndpoint', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'existing-jwt');
    const originalAdapter = api.defaults.adapter;

    api.defaults.adapter = async (config) => {
      throw makeAxiosError(401, { message: 'Unauthorized' }, config.url ?? '');
    };

    try {
      await expect(api.post('/auth/login', { username: 'u', password: 'p' })).rejects.toBeTruthy();
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('existing-jwt');

      await expect(api.get('/auth/me')).rejects.toBeTruthy();
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    } finally {
      api.defaults.adapter = originalAdapter;
    }
  });

  it('formatHelpers_formatPhpAndManilaDates', () => {
    expect(formatPhp(1250)).toBe('₱1,250.00');
    expect(formatPhp('0')).toBe('₱0.00');
    expect(formatManilaDate('2026-12-20T18:30:00Z')).toContain('Dec 21, 2026');
    expect(formatManilaDateTime('2026-12-20T18:30:00Z')).toContain('Dec 21, 2026');
    expect(formatManilaDateTime('2026-12-20T18:30:00Z')).toContain('2:30');
  });

  it('confirmModal_closesOnEscapeKey', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmModal
        open
        title="Confirm action"
        description="Double-check before continuing."
        confirmLabel="Confirm"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirmModal_trapsTabAndShiftTabFocusInsideDialog', async () => {
    const user = userEvent.setup();

    render(
      <div>
        <button type="button">Outside action</button>
        <ConfirmModal
          open
          title="Confirm transfer"
          description="Verify recipient before continuing."
          confirmLabel="Confirm"
          onConfirm={vi.fn()}
          onCancel={vi.fn()}
        />
      </div>,
    );

    const dialog = screen.getByRole('dialog');
    const closeButton = within(dialog).getByRole('button', { name: /close dialog/i });
    const cancelButton = within(dialog).getByRole('button', { name: /^cancel$/i });
    const confirmButton = within(dialog).getByRole('button', { name: /^confirm$/i });
    const outsideButton = screen.getByRole('button', { name: /outside action/i });

    expect(cancelButton).toHaveFocus();

    await user.tab();
    expect(confirmButton).toHaveFocus();

    await user.tab();
    expect(closeButton).toHaveFocus();

    await user.tab({ shift: true });
    expect(confirmButton).toHaveFocus();

    await user.tab();
    expect(closeButton).toHaveFocus();

    await user.tab();
    expect(cancelButton).toHaveFocus();
    expect(outsideButton).not.toHaveFocus();
  });

  it('authContext_staleAuthMe_doesNotResurrectClearedSessionAfterLogout', async () => {
    const user = userEvent.setup();
    const deferredMe = createDeferred<{ data: UserProfileDto }>();
    localStorage.setItem(TOKEN_STORAGE_KEY, 'stale-jwt');
    vi.spyOn(api, 'get').mockReturnValueOnce(deferredMe.promise as never);
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: { message: 'Logged out.', wittyMessage: 'Bye!' },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-token')).toHaveTextContent('NONE');
      expect(screen.getByTestId('auth-user')).toHaveTextContent('NONE');
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    });

    await act(async () => {
      deferredMe.resolve({ data: makeCustomer({ username: 'stale.user' }) });
      await deferredMe.promise;
    });

    expect(screen.getByTestId('auth-token')).toHaveTextContent('NONE');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('NONE');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('auth-loading')).toHaveTextContent('false');
  });

  it('authContext_staleAuthMe_doesNotOverwriteNewerToken', async () => {
    const user = userEvent.setup();
    const deferredMountMe = createDeferred<{ data: UserProfileDto }>();
    const deferredRefreshMe = createDeferred<{ data: UserProfileDto }>();
    const newerUser = makeCustomer({ id: 42, username: 'fresh.user', fullName: 'Fresh User' });

    localStorage.setItem(TOKEN_STORAGE_KEY, 'old-jwt');
    vi.spyOn(api, 'get')
      .mockReturnValueOnce(deferredMountMe.promise as never)
      .mockReturnValueOnce(deferredRefreshMe.promise as never);
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: { message: 'Logged out.', wittyMessage: 'Bye!' },
    });

    render(
      <AuthProvider>
        <AuthProbe newerUser={newerUser} />
      </AuthProvider>,
    );

    await user.click(screen.getByRole('button', { name: /rotate token/i }));

    expect(screen.getByTestId('auth-token')).toHaveTextContent('newer-jwt');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('fresh.user');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('newer-jwt');

    await act(async () => {
      deferredMountMe.resolve({ data: makeCustomer({ username: 'old.user' }) });
      await deferredMountMe.promise;
    });

    expect(screen.getByTestId('auth-token')).toHaveTextContent('newer-jwt');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('fresh.user');
    expect(screen.getByTestId('auth-loading')).toHaveTextContent('false');

    await user.click(screen.getByRole('button', { name: /refresh/i }));
    await user.click(screen.getByRole('button', { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-token')).toHaveTextContent('NONE');
    });

    await act(async () => {
      deferredRefreshMe.resolve({ data: makeCustomer({ username: 'stale.refresh' }) });
      await deferredRefreshMe.promise;
    });

    expect(screen.getByTestId('auth-token')).toHaveTextContent('NONE');
    expect(screen.getByTestId('auth-user')).toHaveTextContent('NONE');
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});
