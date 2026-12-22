import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { ToastContainer } from '../components/ToastContainer';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { api, TOKEN_STORAGE_KEY } from '../lib/api';
import {
  formatManilaDateTime,
  formatPhp,
  parseMoneyToCents,
  validateTransactionAmount,
} from '../lib/format';
import type { UserProfileDto } from '../types/api';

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
    avatarId: 'sprout',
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
      statusText: status === 400 ? 'Bad Request' : 'Error',
      headers,
      config: { headers, url },
    },
  );
}

function renderCustomerApp(initialEntries: string[]) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt-initial');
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
  localStorage.clear();
});

describe('Task 6: Frontend Customer Banking Portal', () => {
  it('dashboardPage_displaysFormattedBalanceAccountNumberQuickActionsAndRecentTransactions', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      if (url === '/customer/dashboard') {
        return {
          data: {
            accountNumber: '09171234567',
            balance: '1250.00',
            accountStatus: 'ACTIVE',
            totalCashIn: '2000.00',
            totalTransferredOut: '1000.00',
            totalReceivedIn: '250.00',
            recentTransactions: [
              {
                referenceNumber: 'TXN-20261221-100001',
                type: 'CASH_IN',
                direction: 'CASH_IN',
                amount: '500.00',
                balanceAfter: '1250.00',
                counterpartyAccountNumber: null,
                counterpartyName: 'Self (Cash In)',
                note: 'Sweldo deposit',
                status: 'COMPLETED',
                createdAt: '2026-12-20T18:30:00Z',
              },
              {
                referenceNumber: 'TXN-20261221-100002',
                type: 'TRANSFER',
                direction: 'OUTGOING',
                amount: '250.00',
                balanceAfter: '750.00',
                counterpartyAccountNumber: '09178881122',
                counterpartyName: 'Maria Santos',
                note: 'Lunch split',
                status: 'COMPLETED',
                createdAt: '2026-12-20T17:15:00Z',
              },
            ],
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const first = renderCustomerApp(['/dashboard']);

    expect(await screen.findByRole('heading', { name: /dashboard/i })).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(await within(main).findByText('₱1,250.00')).toBeInTheDocument();
    expect(within(main).getByText('09171234567')).toBeInTheDocument();
    expect(within(main).queryByText(/total cash in/i)).not.toBeInTheDocument();
    expect(within(main).queryByText(/total transferred out/i)).not.toBeInTheDocument();
    expect(within(main).queryByText(/total received in/i)).not.toBeInTheDocument();
    const quickActions = within(main).getByRole('navigation', { name: /quick banking actions/i });
    expect(within(quickActions).getByRole('link', { name: /top up/i })).toHaveAttribute('href', '/cash-in');
    expect(within(quickActions).getByRole('link', { name: /send funds/i })).toHaveAttribute('href', '/transfer');
    expect(within(quickActions).getByRole('link', { name: /ledger/i })).toHaveAttribute('href', '/transactions');
    expect(within(quickActions).getByRole('link', { name: /settings/i })).toHaveAttribute('href', '/settings');
    expect(within(main).getByText('TXN-20261221-100001')).toBeInTheDocument();
    expect(within(main).getByText('Maria Santos')).toBeInTheDocument();
    expect(within(main).getByText('+₱500.00')).toBeInTheDocument();
    expect(within(main).getByText('-₱250.00')).toBeInTheDocument();
    expect(within(main).getByText(formatManilaDateTime('2026-12-20T18:30:00Z'))).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /cash in/i })).toHaveAttribute('href', '/cash-in');
    expect(within(main).getByRole('link', { name: /transfer/i })).toHaveAttribute('href', '/transfer');
    expect(within(main).getByRole('region', { name: /activity dynamics/i })).toBeInTheDocument();

    first.unmount();

    vi.restoreAllMocks();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer({ balance: '0.00' }) };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      if (url === '/customer/dashboard') {
        return {
          data: {
            accountNumber: '09171234567',
            balance: '0.00',
            accountStatus: 'ACTIVE',
            totalCashIn: '0.00',
            totalTransferredOut: '0.00',
            totalReceivedIn: '0.00',
            recentTransactions: [],
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderCustomerApp(['/dashboard']);
    expect(
      await screen.findByText("Nothing happened. You're financially inactive."),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /sign out/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('cashInPage_selectsPresetChip_confirmsModal_andShowsReceiptWithReferenceNumber', async () => {
    const user = userEvent.setup();
    let balance = '1250.00';
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer({ balance }) };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const postSpy = vi.spyOn(api, 'post').mockImplementationOnce(async () => {
      balance = '1750.00';
      return {
        data: {
          referenceNumber: 'TXN-20261221-555001',
          type: 'CASH_IN',
          amount: '500.00',
          balanceAfter: '1750.00',
          counterpartyAccountNumber: null,
          counterpartyName: 'Self (Cash In)',
          note: 'Bonus payout',
          status: 'COMPLETED',
          createdAt: '2026-12-21T03:00:00Z',
          wittyMessage: 'Money has entered the building!',
        },
      };
    });

    renderCustomerApp(['/cash-in']);

    await screen.findByRole('heading', { name: /^cash in$/i });
    await waitFor(() => {
      expect(getSpy.mock.calls.filter((c) => c[0] === '/auth/me').length).toBeGreaterThanOrEqual(2);
    });
    await user.click(screen.getByRole('button', { name: '₱500' }));
    await user.type(screen.getByLabelText(/note/i), 'Bonus payout');
    await user.click(screen.getByRole('button', { name: /^cash in$/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('₱500.00');
    expect(dialog).toHaveTextContent('₱1,250.00');
    expect(dialog).toHaveTextContent('₱1,750.00');
    expect(postSpy).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: /confirm cash in/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/customer/cash-in', {
        amount: '500.00',
        note: 'Bonus payout',
      });
    });

    const main = screen.getByRole('main');
    expect(await within(main).findByText('TXN-20261221-555001')).toBeInTheDocument();
    expect(within(main).getByText('₱1,750.00')).toBeInTheDocument();
    expect(within(main).getByText('Money has entered the building!')).toBeInTheDocument();
    expect(within(main).getByRole('button', { name: /cash in again/i })).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: /back to dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    await waitFor(() => {
      expect(getSpy.mock.calls.filter((c) => c[0] === '/auth/me').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('cashInPage_validatesAmountRangeAndDecimals_andDisplaysBackendError', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const postSpy = vi.spyOn(api, 'post').mockRejectedValueOnce(
      makeAxiosError(
        400,
        {
          timestamp: '2026-12-21T03:00:00Z',
          status: 400,
          error: 'Bad Request',
          message: 'Your account is disabled.',
          wittyMessage: 'Vault access is temporarily on timeout.',
        },
        '/customer/cash-in',
      ),
    );

    renderCustomerApp(['/cash-in']);
    const amountInput = await screen.findByLabelText(/amount/i);

    await user.type(amountInput, '0.50');
    await user.click(screen.getByRole('button', { name: /^cash in$/i }));
    expect(await screen.findByText(/at least ₱1\.00/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, '10.123');
    await user.click(screen.getByRole('button', { name: /^cash in$/i }));
    expect(await screen.findByText(/at most 2 decimal places/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, '1000000.01');
    await user.click(screen.getByRole('button', { name: /^cash in$/i }));
    expect(await screen.findByText(/not exceed ₱1,000,000\.00/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, '200');
    await user.click(screen.getByRole('button', { name: /^cash in$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm cash in/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Your account is disabled.');
    expect(alert).toHaveTextContent('Vault access is temporarily on timeout.');
  });

  it('transferPage_twoStepLookupShowsRecipientName_confirmsTransfer_andRendersReceipt', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string, config) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      if (url === '/customer/accounts/lookup') {
        expect(config?.params).toEqual({ accountNumber: '09178881122' });
        return {
          data: {
            accountNumber: '09178881122',
            recipientName: 'Maria Santos',
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        referenceNumber: 'TXN-20261221-888002',
        type: 'TRANSFER',
        amount: '300.00',
        balanceAfter: '950.00',
        counterpartyAccountNumber: '09178881122',
        counterpartyName: 'Maria Santos',
        note: 'Rent share',
        status: 'COMPLETED',
        createdAt: '2026-12-21T04:00:00Z',
        wittyMessage: 'Money successfully escaped your account.',
      },
    });

    renderCustomerApp(['/transfer']);

    const accountInput = await screen.findByLabelText(/recipient account number/i);
    await user.type(accountInput, '+63 917-888-1122');
    await user.click(screen.getByRole('button', { name: /verify recipient/i }));

    expect(await screen.findByText('Maria Santos')).toBeInTheDocument();
    expect(screen.getByText('09178881122')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/customer/accounts/lookup', {
      params: { accountNumber: '09178881122' },
    });

    await user.click(screen.getByRole('button', { name: /^change$/i }));
    expect(screen.getByLabelText(/recipient account number/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /verify recipient/i }));
    expect(await screen.findByText('Maria Santos')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/amount/i), '300');
    await user.type(screen.getByLabelText(/note/i), 'Rent share');
    await user.click(screen.getByRole('button', { name: /^continue$/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Maria Santos');
    expect(dialog).toHaveTextContent('09178881122');
    expect(dialog).toHaveTextContent('₱300.00');
    expect(dialog).toHaveTextContent('₱950.00');
    expect(postSpy).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: /confirm transfer/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/customer/transfers', {
        recipientAccountNumber: '09178881122',
        amount: '300.00',
        note: 'Rent share',
      });
    });

    const main = screen.getByRole('main');
    expect(await within(main).findByText('TXN-20261221-888002')).toBeInTheDocument();
    expect(within(main).getByText('Maria Santos')).toBeInTheDocument();
    expect(within(main).getByText('09178881122')).toBeInTheDocument();
    expect(within(main).getByText(formatPhp(950))).toBeInTheDocument();
    expect(within(main).getByText('Money successfully escaped your account.')).toBeInTheDocument();
  });

  it('transferPage_insufficientBalanceError_displaysBackendMessageAndWittyMessage', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer({ balance: '100.00' }) };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      if (url === '/customer/accounts/lookup') {
        return {
          data: {
            accountNumber: '09178881122',
            recipientName: 'Maria Santos',
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.spyOn(api, 'post').mockRejectedValueOnce(
      makeAxiosError(
        400,
        {
          timestamp: '2026-12-21T04:00:00Z',
          status: 400,
          error: 'Bad Request',
          message: 'Insufficient balance.',
          wittyMessage: 'Your dreams are bigger than your balance.',
        },
        '/customer/transfers',
      ),
    );

    renderCustomerApp(['/transfer']);
    await user.type(await screen.findByLabelText(/recipient account number/i), '09178881122');
    await user.click(screen.getByRole('button', { name: /verify recipient/i }));
    await screen.findByText('Maria Santos');

    await user.type(screen.getByLabelText(/amount/i), '500');
    await user.click(screen.getByRole('button', { name: /^continue$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm transfer/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Insufficient balance.');
    expect(alert).toHaveTextContent('Your dreams are bigger than your balance.');
  });

  it('transactionsPage_switchesFilterTabs_andRequestsFilteredEndpoint', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string, config) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/transactions') {
        const params = (config?.params ?? {}) as { filter?: string; page?: number };
        const filter = params.filter ?? 'ALL';
        const requestedPage = params.page ?? 0;
        if (filter === 'OUTGOING') {
          return {
            data: {
              content: [],
              page: 0,
              size: 20,
              totalElements: 0,
              totalPages: 0,
              first: true,
              last: true,
            },
          };
        }
        return {
          data: {
            content: [
              {
                referenceNumber: `TXN-${filter}-001`,
                type: filter === 'INCOMING' ? 'TRANSFER' : 'CASH_IN',
                direction: filter === 'INCOMING' ? 'INCOMING' : 'CASH_IN',
                amount: '400.00',
                balanceAfter: '1250.00',
                counterpartyAccountNumber: filter === 'INCOMING' ? '09172233445' : null,
                counterpartyName: filter === 'INCOMING' ? 'Pedro Reyes' : 'Self (Cash In)',
                note: `${filter} note`,
                status: 'COMPLETED',
                createdAt: '2026-12-21T01:00:00Z',
              },
            ],
            page: requestedPage,
            size: 20,
            totalElements: 25,
            totalPages: 2,
            first: requestedPage === 0,
            last: requestedPage >= 1,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderCustomerApp(['/transactions']);

    expect((await screen.findAllByText('TXN-ALL-001')).length).toBeGreaterThanOrEqual(1);
    expect(getSpy).toHaveBeenCalledWith('/customer/transactions', {
      params: { filter: 'ALL', page: 0, size: 20 },
    });

    await user.click(screen.getByRole('button', { name: /^next$/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/customer/transactions', {
        params: { filter: 'ALL', page: 1, size: 20 },
      });
    });

    await user.click(screen.getByRole('tab', { name: /^incoming$/i }));
    expect((await screen.findAllByText('TXN-INCOMING-001')).length).toBeGreaterThanOrEqual(1);
    expect(getSpy).toHaveBeenCalledWith('/customer/transactions', {
      params: { filter: 'INCOMING', page: 0, size: 20 },
    });

    await user.click(screen.getByRole('tab', { name: /^cash in$/i }));
    expect((await screen.findAllByText('TXN-CASH_IN-001')).length).toBeGreaterThanOrEqual(1);
    expect(getSpy).toHaveBeenCalledWith('/customer/transactions', {
      params: { filter: 'CASH_IN', page: 0, size: 20 },
    });

    await user.click(screen.getByRole('tab', { name: /^outgoing$/i }));
    expect(
      await screen.findByText("Nothing happened. You're financially inactive."),
    ).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/customer/transactions', {
      params: { filter: 'OUTGOING', page: 0, size: 20 },
    });
  });

  it('securityPage_changesPassword_updatesStoredToken_andDisplaysSecurityLogs', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/security/logs') {
        return {
          data: [
            {
              id: 101,
              eventType: 'LOGIN_SUCCESS',
              usernameAttempted: 'juandelacruz',
              ipAddress: '127.0.0.1',
              details: 'Signed in from web portal',
              createdAt: '2026-12-21T02:30:00Z',
            },
            {
              id: 102,
              eventType: 'PASSWORD_CHANGED',
              usernameAttempted: 'juandelacruz',
              ipAddress: '127.0.0.1',
              details: 'Password updated by user',
              createdAt: '2026-12-21T03:30:00Z',
            },
          ],
        };
      }
      if (url === '/customer/reports') {
        return { data: [] };
      }
      if (url === '/customer/transactions') {
        return {
          data: {
            content: [],
            page: 0,
            size: 20,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const putSpy = vi.spyOn(api, 'put').mockResolvedValueOnce({
      data: {
        token: 'rotated-customer-jwt',
        tokenType: 'Bearer',
        user: makeCustomer({ fullName: 'Juan Dela Cruz' }),
        message: 'Password updated successfully.',
        wittyMessage: 'New lock installed on your kaban.',
      },
    });

    renderCustomerApp(['/security']);

    // Default tab is Account Settings: security logs & report issue are separated into their own tabs.
    expect(await screen.findByRole('tab', { name: /account settings/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('region', { name: /report a problem/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /security activity logs/i })).not.toBeInTheDocument();

    // Switch to Security Activity Logs tab to inspect logs.
    await user.click(screen.getByRole('tab', { name: /security activity logs/i }));
    expect(screen.getByRole('tab', { name: /security activity logs/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect((await screen.findAllByText('Signed in from web portal')).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.getAllByText('Password Changed').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(formatManilaDateTime('2026-12-21T02:30:00Z')).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('127.0.0.1').length).toBeGreaterThanOrEqual(1);

    // Switch back to Account Settings tab to change password.
    await user.click(screen.getByRole('tab', { name: /account settings/i }));
    expect(screen.getAllByText('ACTIVE').length).toBeGreaterThanOrEqual(1);

    await user.type(screen.getByLabelText(/^current password$/i), 'OldPass@123');
    await user.type(screen.getByLabelText(/^new password$/i), 'short');
    await user.type(screen.getByLabelText(/^confirm new password$/i), 'short');
    await user.click(screen.getByRole('button', { name: /update password/i }));
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(putSpy).not.toHaveBeenCalled();

    const newPasswordInput = screen.getByLabelText(/^new password$/i);
    const confirmInput = screen.getByLabelText(/^confirm new password$/i);
    await user.clear(newPasswordInput);
    await user.clear(confirmInput);
    await user.type(newPasswordInput, 'NewPass@456');
    await user.type(confirmInput, 'Mismatch@456');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(putSpy).not.toHaveBeenCalled();

    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewPass@456');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/customer/security/password', {
        currentPassword: 'OldPass@123',
        newPassword: 'NewPass@456',
      });
    });

    await waitFor(() => {
      expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('rotated-customer-jwt');
    });
    expect(await screen.findByText('New lock installed on your kaban.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^current password$/i)).toHaveValue('');
    expect(screen.getByLabelText(/^new password$/i)).toHaveValue('');
    expect(screen.getByLabelText(/^confirm new password$/i)).toHaveValue('');
  });

  it('securityPage_updatesAvatar_callsAvatarEndpointAndUpdatesSelection', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer({ avatarId: 'sprout' }) };
      }
      if (url === '/customer/security/logs') {
        return { data: [] };
      }
      if (url === '/customer/reports') {
        return { data: [] };
      }
      if (url === '/customer/transactions') {
        return {
          data: {
            content: [],
            page: 0,
            size: 20,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const putSpy = vi.spyOn(api, 'put').mockResolvedValueOnce({
      data: makeCustomer({ avatarId: 'ocean' }),
    });

    renderCustomerApp(['/security']);

    const sproutButton = await screen.findByRole('button', { name: /choose sprout avatar/i });
    const oceanButton = screen.getByRole('button', { name: /choose ocean avatar/i });
    expect(sproutButton).toHaveAttribute('aria-pressed', 'true');
    expect(oceanButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(oceanButton);

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/customer/security/avatar', {
        avatarId: 'ocean',
      });
    });

    expect(await screen.findByText('Profile picture updated!')).toBeInTheDocument();
    expect(oceanButton).toHaveAttribute('aria-pressed', 'true');
    expect(sproutButton).toHaveAttribute('aria-pressed', 'false');
  });

  it('formatMoneyHelpers_rejectMalformedCommas_andAcceptValidGrouping', () => {
    for (const invalid of ['5,50', '1,,000', '50.0,0', '1000,000', ',1000']) {
      expect(validateTransactionAmount(invalid).valid).toBe(false);
      expect(parseMoneyToCents(invalid)).toBeNull();
    }
    expect(validateTransactionAmount('1,000.123')).toEqual({
      valid: false,
      error: 'Amount must have at most 2 decimal places.',
    });
    expect(validateTransactionAmount('1,000.50')).toEqual({
      valid: true,
      cents: 100050n,
      normalizedAmount: '1000.50',
    });
    expect(validateTransactionAmount('1000.50')).toEqual({
      valid: true,
      cents: 100050n,
      normalizedAmount: '1000.50',
    });
    expect(parseMoneyToCents('1,000.50')).toBe(100050n);
    expect(parseMoneyToCents('1000.50')).toBe(100050n);
  });

  it('transactionsPage_hidesPreviousFilterRows_whenNextFilterRequestFails', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string, config) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/transactions') {
        const params = (config?.params ?? {}) as { filter?: string };
        if (params.filter === 'INCOMING') {
          throw makeAxiosError(
            500,
            {
              timestamp: '2026-12-21T05:00:00Z',
              status: 500,
              error: 'Internal Server Error',
              message: 'Could not load transactions.',
              wittyMessage: 'The ledger clerk dropped a folder.',
            },
            '/customer/transactions',
          );
        }
        return {
          data: {
            content: [
              {
                referenceNumber: 'TXN-ALL-999',
                type: 'CASH_IN',
                direction: 'CASH_IN',
                amount: '150.00',
                balanceAfter: '1250.00',
                counterpartyAccountNumber: null,
                counterpartyName: 'Self (Cash In)',
                note: 'Initial row',
                status: 'COMPLETED',
                createdAt: '2026-12-21T01:00:00Z',
              },
            ],
            page: 0,
            size: 20,
            totalElements: 25,
            totalPages: 2,
            first: true,
            last: false,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderCustomerApp(['/transactions']);

    expect((await screen.findAllByText('TXN-ALL-999')).length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('tab', { name: /^incoming$/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load transactions.');
    expect(alert).toHaveTextContent('The ledger clerk dropped a folder.');
    expect(screen.queryByText('TXN-ALL-999')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^next$/i })).not.toBeInTheDocument();
    expect(
      screen.queryByText("Nothing happened. You're financially inactive."),
    ).not.toBeInTheDocument();
  });

  it('reportProblemSection_showsInstantAnswer_supportsOther_andSubmitsWithTransactionReference', async () => {
    const user = userEvent.setup();
    const submittedReports: Array<Record<string, unknown>> = [];

    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/security/logs') {
        return { data: [] };
      }
      if (url === '/customer/reports') {
        return { data: [...submittedReports] };
      }
      if (url === '/customer/transactions') {
        return {
          data: {
            content: [
              {
                referenceNumber: 'TXN-20261221-100002',
                type: 'TRANSFER',
                direction: 'OUTGOING',
                amount: '250.00',
                balanceAfter: '750.00',
                counterpartyAccountNumber: '09178881122',
                counterpartyName: 'Maria Santos',
                note: 'Lunch split',
                status: 'COMPLETED',
                createdAt: '2026-12-20T17:15:00Z',
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const postSpy = vi.spyOn(api, 'post').mockImplementation(async (url: string, body) => {
      if (url === '/customer/reports') {
        const payload = body as {
          category: string;
          title: string;
          description: string;
          transactionReference?: string;
        };
        const created = {
          id: submittedReports.length + 1,
          category: payload.category,
          title: payload.title,
          description: payload.description,
          transactionReference: payload.transactionReference ?? null,
          status: 'OPEN',
          adminNote: null,
          resolvedAt: null,
          createdAt: '2026-12-21T06:00:00Z',
          updatedAt: '2026-12-21T06:00:00Z',
        };
        submittedReports.unshift(created);
        return { data: created };
      }
      throw new Error(`Unexpected POST ${url}`);
    });

    renderCustomerApp(['/settings']);

    expect(await screen.findByRole('heading', { name: /^settings$/i })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /report a problem/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /report issue/i }));
    expect(screen.getByRole('tab', { name: /report issue/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('region', { name: /change password/i })).not.toBeInTheDocument();
    const reportSection = await screen.findByRole('region', { name: /report a problem/i });

    // Click preset card and verify instant ready-made answer appears
    await user.click(
      within(reportSection).getByRole('button', { name: /sent money to the wrong account/i }),
    );
    const instantAnswer = within(reportSection).getByRole('region', {
      name: /instant help answer/i,
    });
    expect(instantAnswer).toHaveTextContent(/quick check before escalating/i);
    expect(within(instantAnswer).getByRole('button', { name: /escalate to admin/i })).toBeInTheDocument();

    // Attach transaction from dropdown and submit
    const txSelect = within(reportSection).getByLabelText(/choose from recent transactions/i);
    await waitFor(() => {
      expect(within(txSelect).getByRole('option', { name: /TXN-20261221-100002/i })).toBeInTheDocument();
    });
    await user.selectOptions(txSelect, 'TXN-20261221-100002');
    await user.type(
      within(reportSection).getByLabelText(/what happened/i),
      'Sent ₱250 to the wrong mobile number.',
    );
    await user.click(within(reportSection).getByRole('button', { name: /submit report/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/customer/reports', {
        category: 'WRONG_TRANSFER',
        title: 'Sent money to the wrong account',
        description: 'Sent ₱250 to the wrong mobile number.',
        transactionReference: 'TXN-20261221-100002',
      });
    });

    expect(await within(reportSection).findByText('Sent ₱250 to the wrong mobile number.')).toBeInTheDocument();
    expect(within(reportSection).getByText('TXN-20261221-100002')).toBeInTheDocument();

    // Selecting OTHER clears title so user can type custom problem
    await user.click(within(reportSection).getByRole('button', { name: /other problem/i }));
    const titleInput = within(reportSection).getByLabelText(/report title/i);
    expect(titleInput).toHaveValue('');
    await user.type(titleInput, 'Avatar picker felt slow');
    await user.type(
      within(reportSection).getByLabelText(/what happened/i),
      'Took 3 seconds to save my avatar choice.',
    );
    await user.click(within(reportSection).getByRole('button', { name: /submit report/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/customer/reports', {
        category: 'OTHER',
        title: 'Avatar picker felt slow',
        description: 'Took 3 seconds to save my avatar choice.',
      });
    });
    expect(await within(reportSection).findByText('Avatar picker felt slow')).toBeInTheDocument();
  });

  it('transferPage_recentContactChipAndQueryParam_lookUpAndAdvanceToAmountStep', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/contacts/recent') {
        return {
          data: [
            {
              accountNumber: '09178881122',
              firstName: 'Maria',
              fullName: 'Maria Santos',
              avatarId: 'peach',
              lastTransactionAt: '2026-12-20T17:15:00Z',
              transactionCount: 2,
            },
          ],
        };
      }
      if (url === '/customer/accounts/lookup') {
        return {
          data: {
            accountNumber: '09178881122',
            recipientName: 'Maria Santos',
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const first = renderCustomerApp(['/transfer']);
    const mariaChip = await screen.findByRole('button', { name: /maria/i });
    await user.click(mariaChip);

    expect(await screen.findByLabelText(/amount/i)).toBeInTheDocument();
    expect(screen.getByText('Maria Santos')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/customer/accounts/lookup', {
      params: { accountNumber: '09178881122' },
    });
    first.unmount();

    getSpy.mockClear();
    renderCustomerApp(['/transfer?to=09178881122']);
    expect(await screen.findByLabelText(/amount/i)).toBeInTheDocument();
    expect(screen.getByText('Maria Santos')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/customer/accounts/lookup', {
      params: { accountNumber: '09178881122' },
    });
  });

  it('settingsPage_appearanceSelector_togglesDarkModeAndPersistsPreference', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/security/logs') {
        return { data: [] };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    document.documentElement.classList.remove('dark');
    renderCustomerApp(['/settings']);

    const darkButton = await screen.findByRole('button', { name: /^dark$/i });
    const lightButton = screen.getByRole('button', { name: /^light$/i });
    expect(lightButton).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(darkButton);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('kabanko_theme')).toBe('dark');

    await user.click(lightButton);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('kabanko_theme')).toBe('light');
  });

  it('transferPage_refreshesUserBalanceOnMount', async () => {
    let authMeCount = 0;
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
      if (url === '/auth/me') {
        authMeCount += 1;
        return {
          data: makeCustomer({ balance: authMeCount === 1 ? '1250.00' : '2400.00' }),
        };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderCustomerApp(['/transfer']);

    expect(await screen.findByText('₱2,400.00')).toBeInTheDocument();
    expect(getSpy.mock.calls.filter((c) => c[0] === '/auth/me').length).toBeGreaterThanOrEqual(2);
  });
});
