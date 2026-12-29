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
import { formatManilaDateTime } from '../lib/format';
import type { UserProfileDto } from '../types/api';

function makeAdmin(overrides: Partial<UserProfileDto> = {}): UserProfileDto {
  return {
    id: 99,
    username: 'admin',
    firstName: 'Vault',
    lastName: 'Admin',
    fullName: 'Vault Admin',
    role: 'ADMIN',
    status: 'ACTIVE',
    accountNumber: null,
    balance: null,
    accountStatus: null,
    createdAt: '2026-12-01T00:00:00Z',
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
      statusText: status === 500 ? 'Internal Server Error' : 'Bad Request',
      headers,
      config: { headers, url },
    },
  );
}

function renderAdminApp(initialEntries: string[]) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'admin-jwt-initial');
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

function handleAdminChromeGet(url: string) {
  if (url === '/admin/notifications') {
    return { data: { unreadCount: 0, items: [] } };
  }
  if (url === '/admin/reports-inbox/open-count') {
    return { data: { openCount: 0 } };
  }
  return null;
}

describe('Task 7: Frontend Administrator Portal', () => {
  it('adminDashboard_rendersSystemKpis_andTogglesDailyMonthlyReports', async () => {
    const user = userEvent.setup();
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/dashboard') {
        return {
          data: {
            totalUsers: 24,
            activeUsers: 21,
            disabledUsers: 3,
            totalSystemBalance: '485250.75',
            totalCashInVolume: '620000.00',
            totalTransferVolume: '134749.25',
            totalTransactions: 88,
          },
        };
      }
      if (url === '/admin/reports') {
        const period = (config?.params as { period?: string } | undefined)?.period ?? 'daily';
        if (period === 'monthly') {
          return {
            data: {
              period: 'monthly',
              timezone: 'Asia/Manila',
              buckets: [
                {
                  label: '2026-11',
                  transactionCount: 15,
                  cashInVolume: '120000.00',
                  transferVolume: '45000.00',
                },
                {
                  label: '2026-12',
                  transactionCount: 22,
                  cashInVolume: '250000.00',
                  transferVolume: '89749.25',
                },
              ],
            },
          };
        }
        return {
          data: {
            period: 'daily',
            timezone: 'Asia/Manila',
            buckets: [
              {
                label: '2026-12-20',
                transactionCount: 4,
                cashInVolume: '10000.00',
                transferVolume: '2500.00',
              },
              {
                label: '2026-12-21',
                transactionCount: 7,
                cashInVolume: '18500.50',
                transferVolume: '4200.00',
              },
            ],
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderAdminApp(['/admin']);

    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/big brother is watching\. financially\./i)).toBeInTheDocument();

    const main = screen.getByRole('main');
    expect(await within(main).findByText('₱485,250.75')).toBeInTheDocument();
    expect(within(main).getByText('₱620,000.00')).toBeInTheDocument();
    expect(within(main).getByText('₱134,749.25')).toBeInTheDocument();
    expect(within(main).getByText('24')).toBeInTheDocument();
    expect(within(main).getByText(/21 active/i)).toBeInTheDocument();
    expect(within(main).getByText(/3 disabled/i)).toBeInTheDocument();
    expect(within(main).getByText('88')).toBeInTheDocument();

    // Daily report loaded initially
    expect(await within(main).findByText('2026-12-21')).toBeInTheDocument();
    expect(within(main).getByText('₱18,500.50')).toBeInTheDocument();
    expect(within(main).getByText('₱4,200.00')).toBeInTheDocument();
    expect(getSpy).toHaveBeenCalledWith('/admin/reports', { params: { period: 'daily' } });

    // Admin sidebar navigation links exist
    const nav = screen.getByRole('navigation', { name: /admin navigation/i });
    expect(within(nav).getByRole('link', { name: /overview/i })).toHaveAttribute('href', '/admin');
    expect(within(nav).getByRole('link', { name: /users/i })).toHaveAttribute(
      'href',
      '/admin/users',
    );
    expect(within(nav).getByRole('link', { name: /transactions/i })).toHaveAttribute(
      'href',
      '/admin/transactions',
    );
    expect(within(nav).getByRole('link', { name: /reports/i })).toHaveAttribute(
      'href',
      '/admin/reports',
    );

    // Toggle to Monthly (12m)
    await user.click(screen.getByRole('tab', { name: /monthly \(12m\)/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/admin/reports', { params: { period: 'monthly' } });
    });

    expect(await within(main).findByText('2026-12')).toBeInTheDocument();
    expect(within(main).getByText('₱250,000.00')).toBeInTheDocument();
    expect(within(main).getByText('₱89,749.25')).toBeInTheDocument();
    expect(within(main).queryByText('2026-12-21')).not.toBeInTheDocument();
  });

  it('adminUsers_searchesByUsernameOrAccount_opensDetailModal_andTogglesStatusWithConfirmation', async () => {
    const user = userEvent.setup();
    let juanStatus: 'ACTIVE' | 'DISABLED' = 'ACTIVE';

    const makeJuan = () => ({
      id: 7,
      username: 'juandelacruz',
      firstName: 'Juan',
      lastName: 'Dela Cruz',
      fullName: 'Juan Dela Cruz',
      accountNumber: 'KBK-4821-9034',
      balance: '3250.50',
      status: juanStatus,
      createdAt: '2026-12-10T01:00:00Z',
    });

    const maria = {
      id: 8,
      username: 'mariasantos',
      firstName: 'Maria',
      lastName: 'Santos',
      fullName: 'Maria Santos',
      accountNumber: 'KBK-7711-2200',
      balance: '950.00',
      status: 'DISABLED' as const,
      createdAt: '2026-12-11T01:00:00Z',
    };

    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/users') {
        const params = (config?.params ?? {}) as {
          search?: string;
          status?: string;
          page?: number;
          size?: number;
        };
        const all = [makeJuan(), maria];
        const term = (params.search ?? '').toLowerCase();
        const filtered = all.filter((item) => {
          const matchesStatus = !params.status || params.status === 'ALL' || item.status === params.status;
          const matchesSearch =
            !term ||
            item.username.toLowerCase().includes(term) ||
            item.fullName.toLowerCase().includes(term) ||
            item.accountNumber.toLowerCase().includes(term);
          return matchesStatus && matchesSearch;
        });
        return {
          data: {
            content: filtered,
            page: params.page ?? 0,
            size: params.size ?? 20,
            totalElements: filtered.length,
            totalPages: filtered.length > 0 ? 1 : 0,
            first: true,
            last: true,
          },
        };
      }
      if (url === '/admin/users/7') {
        return {
          data: {
            ...makeJuan(),
            recentTransactions: [
              {
                referenceNumber: 'TXN-20261221-700001',
                type: 'CASH_IN',
                direction: 'CASH_IN',
                amount: '1500.00',
                balanceAfter: '3250.50',
                counterpartyAccountNumber: null,
                counterpartyName: 'Self (Cash In)',
                note: 'Allowance',
                status: 'COMPLETED',
                createdAt: '2026-12-21T02:15:00Z',
              },
            ],
            recentSecurityLogs: [
              {
                id: 101,
                eventType: 'LOGIN_SUCCESS',
                usernameAttempted: 'juandelacruz',
                ipAddress: '127.0.0.1',
                details: 'Signed in via web portal.',
                createdAt: '2026-12-21T02:00:00Z',
              },
            ],
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const patchSpy = vi.spyOn(api, 'patch').mockImplementation(async (url, payload) => {
      if (url === '/admin/users/7/status') {
        const nextStatus = (payload as { status: 'ACTIVE' | 'DISABLED' }).status;
        juanStatus = nextStatus;
        return { data: makeJuan() };
      }
      throw new Error(`Unexpected PATCH ${url}`);
    });

    renderAdminApp(['/admin/users']);

    expect(await screen.findByRole('heading', { name: /^users$/i })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Juan Dela Cruz')).toBeInTheDocument();
    expect(within(table).getByText('Maria Santos')).toBeInTheDocument();
    expect(within(table).getByText('KBK-4821-9034')).toBeInTheDocument();
    expect(within(table).getByText('₱3,250.50')).toBeInTheDocument();

    // Search by account number
    const searchInput = screen.getByLabelText(/search users/i);
    await user.type(searchInput, 'KBK-4821-9034');

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/admin/users', {
        params: { search: 'KBK-4821-9034', status: 'ALL', page: 0, size: 20 },
      });
    });

    await waitFor(() => {
      const updatedTable = screen.getByRole('table');
      expect(within(updatedTable).getByText('Juan Dela Cruz')).toBeInTheDocument();
      expect(within(updatedTable).queryByText('Maria Santos')).not.toBeInTheDocument();
    });

    // Open Inspect detail modal
    const juanRow = within(screen.getByRole('table')).getByText('Juan Dela Cruz').closest('tr');
    expect(juanRow).not.toBeNull();
    await user.click(within(juanRow!).getByRole('button', { name: /^inspect$/i }));

    const detailDialog = await screen.findByRole('dialog');
    expect(await within(detailDialog).findByText('TXN-20261221-700001')).toBeInTheDocument();
    expect(within(detailDialog).getByText('Allowance')).toBeInTheDocument();
    expect(within(detailDialog).getByText('Signed in via web portal.')).toBeInTheDocument();
    expect(within(detailDialog).getByText('127.0.0.1')).toBeInTheDocument();
    expect(within(detailDialog).getByText(formatManilaDateTime('2026-12-21T02:15:00Z'))).toBeInTheDocument();
    expect(detailDialog.textContent?.toLowerCase()).not.toContain('passwordhash');
    expect(detailDialog.textContent?.toLowerCase()).not.toContain('$2a$');
    expect(detailDialog.textContent?.toLowerCase()).not.toContain('$2b$');

    // Close modal with Escape
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Deactivate with ConfirmModal
    const activeRow = within(screen.getByRole('table')).getByText('Juan Dela Cruz').closest('tr')!;
    await user.click(within(activeRow).getByRole('button', { name: /^deactivate$/i }));

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByText(/revokes all active sessions/i)).toBeInTheDocument();
    expect(patchSpy).not.toHaveBeenCalled();

    await user.click(within(confirmDialog).getByRole('button', { name: /^deactivate$/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/admin/users/7/status', { status: 'DISABLED' });
    });

    expect(await screen.findByText(/juan dela cruz.*disabled/i)).toBeInTheDocument();

    // Row now shows Activate button and DISABLED badge
    await waitFor(() => {
      const refreshedRow = within(screen.getByRole('table')).getByText('Juan Dela Cruz').closest('tr')!;
      expect(within(refreshedRow).getByText('DISABLED')).toBeInTheDocument();
      expect(within(refreshedRow).getByRole('button', { name: /^activate$/i })).toBeInTheDocument();
    });

    // Re-activate via ConfirmModal
    const disabledRow = within(screen.getByRole('table')).getByText('Juan Dela Cruz').closest('tr')!;
    await user.click(within(disabledRow).getByRole('button', { name: /^activate$/i }));
    const reactivateDialog = await screen.findByRole('dialog');
    await user.click(within(reactivateDialog).getByRole('button', { name: /^activate$/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/admin/users/7/status', { status: 'ACTIVE' });
    });
  });

  it('adminTransactions_filtersByTypeAndSearchQuery', async () => {
    const user = userEvent.setup();
    const cashInTx = {
      referenceNumber: 'TXN-20261221-900001',
      type: 'CASH_IN' as const,
      sourceAccountNumber: null,
      sourceOwnerName: null,
      destinationAccountNumber: 'KBK-4821-9034',
      destinationOwnerName: 'Juan Dela Cruz',
      amount: '5000.00',
      status: 'COMPLETED' as const,
      note: 'Salary deposit',
      createdAt: '2026-12-21T01:00:00Z',
      reversed: false,
      reversalReferenceNumber: null,
      reversedTransactionId: null,
      reversedReferenceNumber: null,
    };
    const transferTx = {
      referenceNumber: 'TXN-20261221-900002',
      type: 'TRANSFER' as const,
      sourceAccountNumber: 'KBK-4821-9034',
      sourceOwnerName: 'Juan Dela Cruz',
      destinationAccountNumber: 'KBK-7711-2200',
      destinationOwnerName: 'Maria Santos',
      amount: '1250.00',
      status: 'COMPLETED' as const,
      note: 'Rent share',
      createdAt: '2026-12-21T03:30:00Z',
      reversed: false,
      reversalReferenceNumber: null,
      reversedTransactionId: null,
      reversedReferenceNumber: null,
    };

    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/transactions') {
        const params = (config?.params ?? {}) as {
          search?: string;
          type?: string;
          page?: number;
          size?: number;
        };
        const all = [cashInTx, transferTx];
        const term = (params.search ?? '').toLowerCase();
        const filtered = all.filter((tx) => {
          const matchesType = !params.type || params.type === 'ALL' || tx.type === params.type;
          const matchesSearch =
            !term ||
            tx.referenceNumber.toLowerCase().includes(term) ||
            (tx.sourceAccountNumber ?? '').toLowerCase().includes(term) ||
            tx.destinationAccountNumber.toLowerCase().includes(term) ||
            tx.destinationOwnerName.toLowerCase().includes(term);
          return matchesType && matchesSearch;
        });
        return {
          data: {
            content: filtered,
            page: params.page ?? 0,
            size: params.size ?? 20,
            totalElements: filtered.length,
            totalPages: filtered.length > 0 ? 1 : 0,
            first: true,
            last: true,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    renderAdminApp(['/admin/transactions']);

    expect(await screen.findByRole('heading', { name: /^transactions$/i })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(within(table).getByText('TXN-20261221-900001')).toBeInTheDocument();
    expect(within(table).getByText('System Cash-In')).toBeInTheDocument();
    expect(within(table).getByText('TXN-20261221-900002')).toBeInTheDocument();
    expect(within(table).getByText('₱5,000.00')).toBeInTheDocument();
    expect(within(table).getByText('₱1,250.00')).toBeInTheDocument();
    expect(within(table).getByText(formatManilaDateTime('2026-12-21T03:30:00Z'))).toBeInTheDocument();

    // Filter by Transfer
    await user.click(screen.getByRole('tab', { name: /^transfer$/i }));

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/admin/transactions', {
        params: { search: '', type: 'TRANSFER', page: 0, size: 20 },
      });
    });

    await waitFor(() => {
      const updatedTable = screen.getByRole('table');
      expect(within(updatedTable).getByText('TXN-20261221-900002')).toBeInTheDocument();
      expect(within(updatedTable).queryByText('TXN-20261221-900001')).not.toBeInTheDocument();
    });

    // Search by reference number
    const searchInput = screen.getByLabelText(/search transactions/i);
    await user.type(searchInput, '900002');

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/admin/transactions', {
        params: { search: '900002', type: 'TRANSFER', page: 0, size: 20 },
      });
    });

    // Filter by Cash In with same search -> wait for API response before asserting empty state
    await user.click(screen.getByRole('tab', { name: /^cash in$/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/admin/transactions', {
        params: { search: '900002', type: 'CASH_IN', page: 0, size: 20 },
      });
    });
    expect(await screen.findByText(/no transactions found/i)).toBeInTheDocument();
  });

  it('adminTabs_showLoadingStateInsteadOfEmptyStateWhileTabRequestIsPending', async () => {
    const user = userEvent.setup();
    let resolveMonthly!: (value: unknown) => void;
    let resolveDisabledUsers!: (value: unknown) => void;
    let resolveCashInTx!: (value: unknown) => void;

    vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/dashboard') {
        return {
          data: {
            totalUsers: 1,
            activeUsers: 1,
            disabledUsers: 0,
            totalSystemBalance: '500.00',
            totalCashInVolume: '500.00',
            totalTransferVolume: '0.00',
            totalTransactions: 1,
          },
        };
      }
      if (url === '/admin/reports') {
        const period = (config?.params as { period?: string } | undefined)?.period;
        if (period === 'monthly') {
          return new Promise((resolve) => {
            resolveMonthly = resolve;
          });
        }
        return {
          data: {
            period: 'daily',
            timezone: 'Asia/Manila',
            buckets: [
              {
                label: '2026-12-21',
                transactionCount: 1,
                cashInVolume: '500.00',
                transferVolume: '0.00',
              },
            ],
          },
        };
      }
      if (url === '/admin/users') {
        const status = (config?.params as { status?: string } | undefined)?.status;
        if (status === 'DISABLED') {
          return new Promise((resolve) => {
            resolveDisabledUsers = resolve;
          });
        }
        return {
          data: {
            content: [
              {
                id: 1,
                username: 'juan',
                firstName: 'Juan',
                lastName: 'Dela Cruz',
                fullName: 'Juan Dela Cruz',
                accountNumber: 'KBK-1111-2222',
                balance: '500.00',
                status: 'ACTIVE',
                createdAt: '2026-12-10T01:00:00Z',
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
      if (url === '/admin/transactions') {
        const type = (config?.params as { type?: string } | undefined)?.type;
        if (type === 'CASH_IN') {
          return new Promise((resolve) => {
            resolveCashInTx = resolve;
          });
        }
        return {
          data: {
            content: [
              {
                referenceNumber: 'TXN-20261221-123456',
                type: 'TRANSFER',
                sourceAccountNumber: 'KBK-1111-2222',
                sourceOwnerName: 'Juan Dela Cruz',
                destinationAccountNumber: 'KBK-3333-4444',
                destinationOwnerName: 'Maria Santos',
                amount: '100.00',
                status: 'COMPLETED',
                note: 'Test',
                createdAt: '2026-12-21T01:00:00Z',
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

    // 1. Dashboard report period tab switch
    const dash = renderAdminApp(['/admin']);
    expect(await screen.findByText('2026-12-21')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /monthly \(12m\)/i }));
    expect(screen.getByLabelText('Loading report data')).toBeInTheDocument();
    expect(screen.queryByText(/no report buckets available/i)).not.toBeInTheDocument();
    resolveMonthly({ data: { period: 'monthly', timezone: 'Asia/Manila', buckets: [] } });
    expect(await screen.findByText(/no report buckets available/i)).toBeInTheDocument();
    dash.unmount();

    // 2. Users status tab switch
    const users = renderAdminApp(['/admin/users']);
    const usersTable = await screen.findByRole('table');
    expect(within(usersTable).getByText('Juan Dela Cruz')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /^disabled$/i }));
    expect(screen.getByLabelText('Loading users')).toBeInTheDocument();
    expect(screen.queryByText(/no customers found/i)).not.toBeInTheDocument();
    resolveDisabledUsers({
      data: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true },
    });
    expect(await screen.findByText(/no customers found/i)).toBeInTheDocument();
    users.unmount();

    // 3. Transactions type tab switch
    renderAdminApp(['/admin/transactions']);
    const txTable = await screen.findByRole('table');
    expect(within(txTable).getByText('TXN-20261221-123456')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /^cash in$/i }));
    expect(screen.getByLabelText('Loading transactions')).toBeInTheDocument();
    expect(screen.queryByText(/no transactions found/i)).not.toBeInTheDocument();
    resolveCashInTx({
      data: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true },
    });
    expect(await screen.findByText(/no transactions found/i)).toBeInTheDocument();
  });

  it('adminUsers_clearsStaleRowsWhenStatusFilterRequestFails', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/users') {
        const status = (config?.params as { status?: string } | undefined)?.status;
        if (status === 'DISABLED') {
          throw makeAxiosError(
            500,
            { message: 'Could not load disabled users.' },
            '/admin/users',
          );
        }
        return {
          data: {
            content: [
              {
                id: 1,
                username: 'activeuser',
                firstName: 'Active',
                lastName: 'User',
                fullName: 'Active User',
                accountNumber: 'KBK-1111-2222',
                balance: '100.00',
                status: 'ACTIVE',
                createdAt: '2026-12-10T01:00:00Z',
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

    renderAdminApp(['/admin/users']);
    const table = await screen.findByRole('table');
    expect(within(table).getByText('Active User')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^disabled$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load disabled users.');
    expect(screen.queryByText('Active User')).not.toBeInTheDocument();
    expect(screen.queryByText(/page 1 of 1/i)).not.toBeInTheDocument();
  });

  it('adminTransactions_clearsStaleRowsWhenTypeFilterRequestFails', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/transactions') {
        const type = (config?.params as { type?: string } | undefined)?.type;
        if (type === 'CASH_IN') {
          throw makeAxiosError(
            500,
            { message: 'Ledger service temporarily unavailable.' },
            '/admin/transactions',
          );
        }
        return {
          data: {
            content: [
              {
                referenceNumber: 'TXN-20261221-888888',
                type: 'TRANSFER',
                sourceAccountNumber: 'KBK-1000-0001',
                sourceOwnerName: 'Juan Dela Cruz',
                destinationAccountNumber: 'KBK-2000-0002',
                destinationOwnerName: 'Maria Santos',
                amount: '300.00',
                status: 'COMPLETED',
                note: 'Coffee',
                createdAt: '2026-12-21T04:00:00Z',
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

    renderAdminApp(['/admin/transactions']);
    const table = await screen.findByRole('table');
    expect(within(table).getByText('TXN-20261221-888888')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^cash in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ledger service temporarily unavailable.',
    );
    expect(screen.queryByText('TXN-20261221-888888')).not.toBeInTheDocument();
    expect(screen.queryByText(/page 1 of 1/i)).not.toBeInTheDocument();
  });

  it('adminLayout_signsOutAndRedirectsToAdminLogin', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/dashboard') {
        return {
          data: {
            totalUsers: 0,
            activeUsers: 0,
            disabledUsers: 0,
            totalSystemBalance: '0.00',
            totalCashInVolume: '0.00',
            totalTransferVolume: '0.00',
            totalTransactions: 0,
          },
        };
      }
      if (url === '/admin/reports') {
        return {
          data: {
            period: 'daily',
            timezone: 'Asia/Manila',
            buckets: [],
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        message: 'Logged out successfully.',
        wittyMessage: 'Leaving already? Your money will miss you.',
      },
    });

    renderAdminApp(['/admin']);
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();

    const signOutButtons = screen.getAllByRole('button', { name: /sign out/i });
    await user.click(signOutButtons[0]);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/logout');
    });
    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(await screen.findByRole('heading', { name: /admin portal/i })).toBeInTheDocument();
  });

  it('adminLayout_notificationBell_showsUnreadCount_dropdownItems_andMarksAllRead', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      if (url === '/admin/notifications') {
        return {
          data: {
            unreadCount: 2,
            items: [
              {
                id: 501,
                type: 'NEW_REPORT',
                title: 'New problem report',
                message: 'Juan Dela Cruz reported a wrong transfer.',
                referenceId: '12',
                read: false,
                createdAt: '2026-12-21T05:00:00Z',
              },
              {
                id: 502,
                type: 'NEW_USER',
                title: 'New user registered',
                message: 'Maria Santos joined KabanKo.',
                referenceId: '09175550199',
                read: false,
                createdAt: '2026-12-21T04:45:00Z',
              },
            ],
          },
        };
      }
      if (url === '/admin/reports-inbox/open-count') {
        return { data: { openCount: 1 } };
      }
      if (url === '/admin/dashboard') {
        return {
          data: {
            totalUsers: 2,
            activeUsers: 2,
            disabledUsers: 0,
            totalSystemBalance: '1000.00',
            totalCashInVolume: '1000.00',
            totalTransferVolume: '0.00',
            totalTransactions: 1,
          },
        };
      }
      if (url === '/admin/reports') {
        return { data: { period: 'daily', timezone: 'Asia/Manila', buckets: [] } };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: { unreadCount: 0 },
    });

    renderAdminApp(['/admin']);

    const badge = await screen.findByTestId('notification-badge');
    expect(badge).toHaveTextContent('2');

    await user.click(screen.getByRole('button', { name: /notifications \(2 unread\)/i }));

    const popover = await screen.findByRole('region', { name: /admin notifications/i });
    expect(within(popover).getByText('New problem report')).toBeInTheDocument();
    expect(within(popover).getByText('New user registered')).toBeInTheDocument();

    await user.click(within(popover).getByRole('button', { name: /mark all read/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/admin/notifications/read-all');
    });
    await waitFor(() => {
      expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    });
  });

  it('adminReportsPage_rendersAttachedTransaction_andReversesWithReportId', async () => {
    const user = userEvent.setup();
    let reversed = false;

    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/reports-inbox') {
        return {
          data: {
            content: [
              {
                id: 12,
                reporterUserId: 7,
                reporterName: 'Juan Dela Cruz',
                reporterEmail: 'juan@kabanko.ph',
                reporterAccountNumber: '09171234567',
                category: 'WRONG_TRANSFER',
                title: 'Sent money to wrong account',
                description: 'Meant to send to Pedro instead.',
                transactionReference: 'TXN-20261221-500001',
                attachedTransaction: {
                  referenceNumber: 'TXN-20261221-500001',
                  type: 'TRANSFER',
                  sourceAccountNumber: '09171234567',
                  sourceOwnerName: 'Juan Dela Cruz',
                  destinationAccountNumber: '09178881122',
                  destinationOwnerName: 'Maria Santos',
                  amount: '450.00',
                  status: 'COMPLETED',
                  note: 'Wrong number',
                  createdAt: '2026-12-21T03:00:00Z',
                  reversed,
                  reversalReferenceNumber: reversed ? 'TXN-20261221-REV999' : null,
                  reversedTransactionId: null,
                  reversedReferenceNumber: null,
                },
                status: reversed ? 'RESOLVED' : 'OPEN',
                adminNote: reversed ? 'Reversed via TXN-20261221-REV999' : null,
                resolvedByUsername: reversed ? 'admin' : null,
                resolvedAt: reversed ? '2026-12-21T05:30:00Z' : null,
                createdAt: '2026-12-21T04:00:00Z',
                updatedAt: '2026-12-21T04:00:00Z',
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

    const postSpy = vi.spyOn(api, 'post').mockImplementationOnce(async () => {
      reversed = true;
      return {
        data: {
          referenceNumber: 'TXN-20261221-REV999',
          type: 'REVERSAL',
          sourceAccountNumber: '09178881122',
          sourceOwnerName: 'Maria Santos',
          destinationAccountNumber: '09171234567',
          destinationOwnerName: 'Juan Dela Cruz',
          amount: '450.00',
          status: 'COMPLETED',
          note: 'Reversal of TXN-20261221-500001',
          createdAt: '2026-12-21T05:30:00Z',
          reversed: false,
          reversalReferenceNumber: null,
          reversedTransactionId: 99,
          reversedReferenceNumber: 'TXN-20261221-500001',
        },
      };
    });

    renderAdminApp(['/admin/reports']);

    expect(await screen.findByRole('heading', { name: /problem reports/i })).toBeInTheDocument();
    expect(await screen.findByText('TXN-20261221-500001')).toBeInTheDocument();
    expect(screen.getByText('₱450.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reverse transaction/i }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/reason/i), 'Confirmed wrong transfer');
    await user.click(within(dialog).getByRole('button', { name: /confirm reversal/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/admin/transactions/TXN-20261221-500001/reverse', {
        reason: 'Confirmed wrong transfer',
        reportId: 12,
      });
    });

    expect(await screen.findByText('Reversed')).toBeInTheDocument();
    expect(screen.getByText('(TXN-20261221-REV999)')).toBeInTheDocument();
    const reportList = screen.getByRole('main').querySelector('ul');
    expect(reportList).not.toBeNull();
    expect(within(reportList!).getByText('Resolved')).toBeInTheDocument();
  });

  it('adminTransactionsPage_reversesTransferWithConfirmationModal', async () => {
    const user = userEvent.setup();
    let reversed = false;

    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/transactions') {
        return {
          data: {
            content: [
              {
                referenceNumber: 'TXN-20261221-900002',
                type: 'TRANSFER',
                sourceAccountNumber: '09171234567',
                sourceOwnerName: 'Juan Dela Cruz',
                destinationAccountNumber: '09178881122',
                destinationOwnerName: 'Maria Santos',
                amount: '1250.00',
                status: 'COMPLETED',
                note: 'Rent share',
                createdAt: '2026-12-21T03:30:00Z',
                reversed,
                reversalReferenceNumber: reversed ? 'TXN-20261221-REV777' : null,
                reversedTransactionId: null,
                reversedReferenceNumber: null,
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

    const postSpy = vi.spyOn(api, 'post').mockImplementationOnce(async () => {
      reversed = true;
      return {
        data: {
          referenceNumber: 'TXN-20261221-REV777',
          type: 'REVERSAL',
          sourceAccountNumber: '09178881122',
          sourceOwnerName: 'Maria Santos',
          destinationAccountNumber: '09171234567',
          destinationOwnerName: 'Juan Dela Cruz',
          amount: '1250.00',
          status: 'COMPLETED',
          note: 'Reversal of TXN-20261221-900002',
          createdAt: '2026-12-21T05:45:00Z',
          reversed: false,
          reversalReferenceNumber: null,
          reversedTransactionId: 50,
          reversedReferenceNumber: 'TXN-20261221-900002',
        },
      };
    });

    renderAdminApp(['/admin/transactions']);

    const table = await screen.findByRole('table');
    expect(within(table).getByText('TXN-20261221-900002')).toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: /^reverse$/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /confirm reversal/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/admin/transactions/TXN-20261221-900002/reverse', {});
    });

    await waitFor(() => {
      const updatedTable = screen.getByRole('table');
      expect(within(updatedTable).getByText('Reversed')).toBeInTheDocument();
      expect(within(updatedTable).getByText('TXN-20261221-REV777')).toBeInTheDocument();
    });
  });

  it('adminSettingsPage_changesAdminPassword_updatesStoredToken_andRefreshesLogs', async () => {
    const user = userEvent.setup();
    let changed = false;

    vi.spyOn(api, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: makeAdmin() };
      }
      const chrome = handleAdminChromeGet(url);
      if (chrome) return chrome;
      if (url === '/admin/security/logs') {
        return {
          data: changed
            ? [
                {
                  id: 2,
                  eventType: 'PASSWORD_CHANGED',
                  ipAddress: '127.0.0.1',
                  details: 'Password changed and previous sessions revoked',
                  createdAt: '2026-12-29T01:00:00Z',
                },
                {
                  id: 1,
                  eventType: 'LOGIN_SUCCESS',
                  ipAddress: '127.0.0.1',
                  details: 'Login successful',
                  createdAt: '2026-12-29T00:50:00Z',
                },
              ]
            : [
                {
                  id: 1,
                  eventType: 'LOGIN_SUCCESS',
                  ipAddress: '127.0.0.1',
                  details: 'Login successful',
                  createdAt: '2026-12-29T00:50:00Z',
                },
              ],
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const putSpy = vi.spyOn(api, 'put').mockImplementationOnce(async () => {
      changed = true;
      return {
        data: {
          token: 'admin-jwt-refreshed',
          tokenType: 'Bearer',
          user: makeAdmin(),
          message: 'Password updated successfully.',
          wittyMessage: 'Fresh lock on the vault. Old keys officially retired.',
        },
      };
    });

    renderAdminApp(['/admin/settings']);

    expect(await screen.findByRole('heading', { name: /^settings$/i })).toBeInTheDocument();
    expect(await screen.findByText('Login successful')).toBeInTheDocument();

    // Validation: mismatch check
    await user.type(screen.getByLabelText(/^current password$/i), 'OldAdmin@123');
    await user.type(screen.getByLabelText(/^new password$/i), 'NewAdmin@456');
    await user.type(screen.getByLabelText(/^confirm new password$/i), 'Different@789');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(putSpy).not.toHaveBeenCalled();

    // Valid submit
    const confirmInput = screen.getByLabelText(/^confirm new password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewAdmin@456');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith('/admin/security/password', {
        currentPassword: 'OldAdmin@123',
        newPassword: 'NewAdmin@456',
      });
    });

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('admin-jwt-refreshed');
    expect(await screen.findByText('Password Changed')).toBeInTheDocument();
  });
});
