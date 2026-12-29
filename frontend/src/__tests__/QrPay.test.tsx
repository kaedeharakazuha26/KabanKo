import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { MyQrModal } from '../components/MyQrModal';
import { ToastContainer } from '../components/ToastContainer';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { api, TOKEN_STORAGE_KEY } from '../lib/api';
import { buildKabanKoQrUrl, parseKabanKoQrPayload } from '../lib/qr';
import type { UserProfileDto } from '../types/api';

function makeCustomer(overrides: Partial<UserProfileDto> = {}): UserProfileDto {
  return {
    id: 1,
    username: 'juan@kabanko.ph',
    firstName: 'Juan',
    lastName: 'Dela Cruz',
    fullName: 'Juan Dela Cruz',
    role: 'CUSTOMER',
    status: 'ACTIVE',
    accountNumber: '09171001001',
    balance: '5000.00',
    accountStatus: 'ACTIVE',
    avatarId: 'ocean',
    createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('QR Pay helpers & UI', () => {
  it('buildKabanKoQrUrl_encodesAccountAmountAndNote', () => {
    const basic = buildKabanKoQrUrl({
      accountNumber: '+63 917 100 1001',
      origin: 'https://kabanko.vercel.app',
    });
    expect(basic).toBe('https://kabanko.vercel.app/transfer?to=09171001001');

    const withRequest = buildKabanKoQrUrl({
      accountNumber: '09171001001',
      amount: '250.5',
      note: 'Ambag sa samgyup',
      origin: 'https://kabanko.vercel.app',
    });
    const parsed = new URL(withRequest);
    expect(parsed.origin).toBe('https://kabanko.vercel.app');
    expect(parsed.pathname).toBe('/transfer');
    expect(parsed.searchParams.get('to')).toBe('09171001001');
    expect(parsed.searchParams.get('amount')).toBe('250.50');
    expect(parsed.searchParams.get('note')).toBe('Ambag sa samgyup');
  });

  it('parseKabanKoQrPayload_acceptsValidFormats_andRejectsInvalid', () => {
    expect(
      parseKabanKoQrPayload(
        'https://kabanko.vercel.app/transfer?to=09172002002&amount=150.00&note=Milk+tea',
      ),
    ).toEqual({
      accountNumber: '09172002002',
      amount: '150.00',
      note: 'Milk tea',
    });

    expect(parseKabanKoQrPayload('/transfer?to=09172002002')).toEqual({
      accountNumber: '09172002002',
    });
    expect(parseKabanKoQrPayload('kabanko:+639172002002')).toEqual({
      accountNumber: '09172002002',
    });
    expect(parseKabanKoQrPayload('09172002002')).toEqual({
      accountNumber: '09172002002',
    });

    expect(parseKabanKoQrPayload('https://evil.example.com/login?to=09172002002')).toBeNull();
    expect(parseKabanKoQrPayload('hello world')).toBeNull();
    expect(parseKabanKoQrPayload('12345')).toBeNull();
    expect(parseKabanKoQrPayload('')).toBeNull();
  });

  it('myQrModal_rendersQrInfo_andTogglesRequestAmount', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MyQrModal
          open
          accountNumber="09171001001"
          holderName="Juan Dela Cruz"
          onClose={() => {}}
        />
        <ToastContainer />
      </ToastProvider>,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Juan Dela Cruz')).toBeInTheDocument();
    expect(screen.getByText('09171001001')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /request a specific amount/i }));
    await user.type(screen.getByLabelText(/amount \(php\)/i), '250');
    await user.type(screen.getByLabelText(/note \(optional\)/i), 'Lunch');

    expect(await screen.findByText(/requested:\s*₱250\.00/i)).toBeInTheDocument();
    expect(screen.getByText(/Lunch/)).toBeInTheDocument();
  });

  it('transferPage_prefillsRecipientAmountAndNoteFromQrDeepLink', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'customer-jwt');
    const getSpy = vi.spyOn(api, 'get').mockImplementation(async (url, config) => {
      if (url === '/auth/me') {
        return { data: makeCustomer() };
      }
      if (url === '/customer/contacts/recent') {
        return { data: [] };
      }
      if (url === '/customer/accounts/lookup') {
        expect((config?.params as { accountNumber?: string })?.accountNumber).toBe('09172002002');
        return {
          data: {
            accountNumber: '09172002002',
            recipientName: 'Maria Santos',
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(
      <MemoryRouter initialEntries={['/transfer?to=09172002002&amount=250.00&note=Ambag']}>
        <AuthProvider>
          <ToastProvider>
            <AppRoutes />
            <ToastContainer />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith('/customer/accounts/lookup', {
        params: { accountNumber: '09172002002' },
      });
    });

    expect(await screen.findByText('Maria Santos')).toBeInTheDocument();
    expect(screen.getByLabelText(/amount \(php\)/i)).toHaveValue('250.00');
    expect(screen.getByLabelText(/note/i)).toHaveValue('Ambag');
  });
});
