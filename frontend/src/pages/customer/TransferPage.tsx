import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  QrCode,
  ScanLine,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';
import { MyQrModal } from '../../components/MyQrModal';
import { ScanQrModal } from '../../components/ScanQrModal';
import { TransactionFlowStage } from '../../components/TransactionFlowStage';
import { UserAvatar } from '../../components/UserAvatar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import {
  copyToClipboard,
  formatCentsAsPhp,
  formatManilaDateTime,
  formatPhp,
  MAX_NOTE_LENGTH,
  normalizePhMobile,
  parseMoneyToCents,
  validateTransactionAmount,
} from '../../lib/format';
import type {
  ExtractedApiError,
  RecentContactDto,
  RecipientLookupResponse,
  TransactionReceipt,
} from '../../types/api';

type TransferStep = 'lookup' | 'amount' | 'receipt';

const STEPS: { id: TransferStep; label: string }[] = [
  { id: 'lookup', label: 'Recipient' },
  { id: 'amount', label: 'Amount' },
  { id: 'receipt', label: 'Receipt' },
];

export function TransferPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [step, setStep] = useState<TransferStep>('lookup');
  const [accountNumberInput, setAccountNumberInput] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [recipient, setRecipient] = useState<RecipientLookupResponse | null>(null);
  const [recentContacts, setRecentContacts] = useState<RecentContactDto[]>([]);

  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ExtractedApiError | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAmount, setPendingAmount] = useState<{
    cents: bigint;
    normalizedAmount: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<TransactionReceipt | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [myQrOpen, setMyQrOpen] = useState(false);
  const [scanQrOpen, setScanQrOpen] = useState(false);

  const lookupAccountNumber = useCallback(async (rawNumber: string) => {
    setApiError(null);
    setAccountError(null);

    const mobileCheck = normalizePhMobile(rawNumber);
    if (!mobileCheck.valid || !mobileCheck.normalized) {
      setAccountError(mobileCheck.error ?? 'Recipient mobile number is required.');
      return;
    }

    setAccountNumberInput(rawNumber);
    setLookingUp(true);
    try {
      const { data } = await api.get<RecipientLookupResponse>('/customer/accounts/lookup', {
        params: { accountNumber: mobileCheck.normalized },
      });
      setRecipient(data);
      setAccountNumberInput(data.accountNumber);
      setStep('amount');
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setLookingUp(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser().catch(() => {
      // Keep current session state if background balance refresh fails.
    });
    let cancelled = false;
    void api
      .get<RecentContactDto[]>('/customer/contacts/recent')
      .then((res) => {
        if (!cancelled && Array.isArray(res.data)) {
          setRecentContacts(res.data);
        }
      })
      .catch(() => {
        // Non-blocking: manual recipient entry still works.
      });
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  useEffect(() => {
    const preselected = searchParams.get('to');
    const preAmount = searchParams.get('amount');
    const preNote = searchParams.get('note');
    const openScan = searchParams.get('scan') === '1';

    if (preselected || preAmount || preNote || openScan) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('to');
          next.delete('amount');
          next.delete('note');
          next.delete('scan');
          return next;
        },
        { replace: true },
      );
    }

    if (preAmount) {
      const check = validateTransactionAmount(preAmount);
      if (check.valid && check.normalizedAmount) {
        setAmountInput(check.normalizedAmount);
      }
    }
    if (preNote) {
      setNote(preNote.slice(0, MAX_NOTE_LENGTH));
    }
    if (preselected) {
      void lookupAccountNumber(preselected);
    } else if (openScan) {
      setScanQrOpen(true);
    }
  }, [searchParams, setSearchParams, lookupAccountNumber]);

  const currentBalanceCents = parseMoneyToCents(user?.balance) ?? 0n;
  const activeStepIndex = STEPS.findIndex((item) => item.id === step);

  const handleLookup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await lookupAccountNumber(accountNumberInput);
  };

  const handleChangeRecipient = () => {
    setRecipient(null);
    setStep('lookup');
    setApiError(null);
    setAmountError(null);
    setNoteError(null);
    setConfirmOpen(false);
    setPendingAmount(null);
  };

  const handleOpenConfirm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);
    setAmountError(null);
    setNoteError(null);

    const validation = validateTransactionAmount(amountInput);
    const trimmedNote = note.trim();

    let hasError = false;
    if (!validation.valid || validation.cents === undefined || !validation.normalizedAmount) {
      setAmountError(validation.error ?? 'Invalid amount.');
      hasError = true;
    }

    if (trimmedNote.length > MAX_NOTE_LENGTH) {
      setNoteError(`Note must not exceed ${MAX_NOTE_LENGTH} characters.`);
      hasError = true;
    }

    if (hasError || validation.cents === undefined || !validation.normalizedAmount) {
      return;
    }

    setPendingAmount({
      cents: validation.cents,
      normalizedAmount: validation.normalizedAmount,
    });
    setConfirmOpen(true);
  };

  const handleConfirmTransfer = async () => {
    if (!recipient || !pendingAmount) return;
    setSubmitting(true);
    setApiError(null);

    const trimmedNote = note.trim();
    try {
      const { data } = await api.post<TransactionReceipt>('/customer/transfers', {
        recipientAccountNumber: recipient.accountNumber,
        amount: pendingAmount.normalizedAmount,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });

      setConfirmOpen(false);
      setReceipt(data);
      setStep('receipt');
      showToast('Transfer successful.', data.wittyMessage, 'success');

      try {
        await refreshUser();
      } catch {
        // Keep displaying the completed receipt even if background profile refresh fails.
      }
    } catch (error) {
      setConfirmOpen(false);
      const extracted = extractApiError(error);
      setApiError(extracted);
      if (extracted.fieldErrors?.amount) {
        setAmountError(extracted.fieldErrors.amount);
      }
      if (extracted.fieldErrors?.note) {
        setNoteError(extracted.fieldErrors.note);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyReference = async () => {
    if (!receipt?.referenceNumber) return;
    const copied = await copyToClipboard(receipt.referenceNumber);
    if (copied) {
      setCopiedRef(true);
      showToast('Reference number copied.', undefined, 'info');
      window.setTimeout(() => setCopiedRef(false), 1800);
    } else {
      showToast('Could not copy reference number.', 'Select it manually instead.', 'error');
    }
  };

  const handleStartOver = () => {
    setStep('lookup');
    setAccountNumberInput('');
    setRecipient(null);
    setAmountInput('');
    setNote('');
    setAccountError(null);
    setAmountError(null);
    setNoteError(null);
    setApiError(null);
    setPendingAmount(null);
    setReceipt(null);
    setCopiedRef(false);
  };

  const remainingCents = pendingAmount ? currentBalanceCents - pendingAmount.cents : currentBalanceCents;
  const isProjectedNegative = remainingCents < 0n;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Transfer</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Verify your recipient first, then confirm the exact peso amount.
        </p>
      </header>

      {/* Step indicator */}
      <ol aria-label="Transfer steps" className="grid grid-cols-3 gap-2">
        {STEPS.map((item, index) => {
          const isCompleted = index < activeStepIndex;
          const isCurrent = index === activeStepIndex;
          return (
            <li
              key={item.id}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold sm:text-sm ${
                isCurrent
                  ? 'border-brand bg-brand-soft text-brand'
                  : isCompleted
                    ? 'border-brand-border bg-emerald-50 text-emerald-800'
                    : 'border-border bg-surface-card text-ink-muted'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  isCurrent
                    ? 'bg-brand text-white'
                    : isCompleted
                      ? 'bg-accent text-white'
                      : 'bg-slate-200 text-ink-muted'
                }`}
              >
                {isCompleted ? <Check className="h-3 w-3" aria-hidden="true" /> : index + 1}
              </span>
              <span className="truncate">{item.label}</span>
            </li>
          );
        })}
      </ol>

      {step === 'lookup' ? (
        <section className="card-soft-solid rounded-3xl p-6 shadow-sm sm:p-8">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3.5">
            <span className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
              Available Balance
            </span>
            <span className="text-lg font-extrabold text-ink tabular-nums">
              {formatPhp(user?.balance ?? 0)}
            </span>
          </div>

          {/* QR Pay Actions */}
          <div className="mb-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setScanQrOpen(true)}
              className="btn-kabanko-gradient inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
            >
              <ScanLine className="h-4.5 w-4.5" aria-hidden="true" />
              <span>Scan QR to Send</span>
            </button>
            <button
              type="button"
              onClick={() => setMyQrOpen(true)}
              className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold text-ink transition-colors hover:border-brand"
            >
              <QrCode className="h-4.5 w-4.5 text-brand" aria-hidden="true" />
              <span>Receive via My QR</span>
            </button>
          </div>

          {apiError ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{apiError.message}</p>
                {apiError.wittyMessage ? (
                  <p className="mt-0.5 text-xs leading-relaxed">{apiError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {recentContacts.length > 0 ? (
            <div className="mb-6">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-brand uppercase">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recent Contacts</span>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {recentContacts.map((contact) => (
                  <button
                    key={contact.accountNumber}
                    type="button"
                    disabled={lookingUp}
                    onClick={() => void lookupAccountNumber(contact.accountNumber)}
                    title={`${contact.fullName} (${contact.accountNumber})`}
                    className="flex min-w-[92px] shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5 text-center transition-all hover:border-brand hover:bg-emerald-50 disabled:opacity-60"
                  >
                    <UserAvatar avatarId={contact.avatarId} size="md" alt={`${contact.fullName} avatar`} />
                    <span className="max-w-[84px] truncate text-xs font-bold text-ink">
                      {contact.firstName}
                    </span>
                    <span className="font-mono text-[10px] font-medium text-ink-muted tabular-nums">
                      {contact.accountNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleLookup} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="transfer-recipient-account"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Recipient account number
              </label>
              <input
                id="transfer-recipient-account"
                name="recipientAccountNumber"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={accountNumberInput}
                onChange={(event) => {
                  setAccountNumberInput(event.target.value);
                  if (accountError) setAccountError(null);
                  if (apiError) setApiError(null);
                }}
                aria-invalid={Boolean(accountError)}
                aria-describedby={accountError ? 'transfer-account-error' : 'transfer-account-hint'}
                placeholder="0917 123 4567"
                className="mt-1.5 block min-h-[48px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 font-mono text-base font-semibold tracking-wide text-ink tabular-nums placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-subtle focus:border-brand focus:bg-white"
              />
              {accountError ? (
                <p id="transfer-account-error" className="mt-1.5 text-xs font-medium text-danger-text">
                  {accountError}
                </p>
              ) : (
                <p id="transfer-account-hint" className="mt-1.5 text-xs text-ink-muted">
                  Enter an active PH mobile number (+63 or 09, spaces/dashes okay) other than your own
                  {user?.accountNumber ? ` (${user.accountNumber})` : ''}.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={lookingUp}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {lookingUp ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{lookingUp ? 'Verifying...' : 'Verify Recipient'}</span>
            </button>
          </form>
        </section>
      ) : null}

      {step === 'amount' && recipient ? (
        <section className="card-soft-solid rounded-3xl p-6 shadow-sm sm:p-8">
          {/* Verified recipient confirmation card */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-border bg-brand-soft p-4">
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-wider text-brand uppercase">
                  Verified recipient
                </p>
                <p className="mt-0.5 truncate text-base font-extrabold text-ink">
                  {recipient.recipientName}
                </p>
                <p className="font-mono text-xs font-semibold text-ink-secondary tabular-nums">
                  {recipient.accountNumber}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleChangeRecipient}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-brand-border bg-white px-3.5 text-xs font-bold text-brand transition-colors hover:bg-emerald-50"
            >
              Change
            </button>
          </div>

          {apiError ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-lg border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{apiError.message}</p>
                {apiError.wittyMessage ? (
                  <p className="mt-0.5 text-xs leading-relaxed">{apiError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleOpenConfirm} noValidate className="space-y-5">
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <label
                  htmlFor="transfer-amount"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Amount (PHP)
                </label>
                <span className="text-xs font-medium text-ink-muted tabular-nums">
                  Available: {formatPhp(user?.balance ?? 0)}
                </span>
              </div>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-ink-muted"
                >
                  ₱
                </span>
                <input
                  id="transfer-amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(event) => {
                    setAmountInput(event.target.value);
                    if (amountError) setAmountError(null);
                  }}
                  aria-invalid={Boolean(amountError)}
                  aria-describedby={amountError ? 'transfer-amount-error' : 'transfer-amount-hint'}
                  placeholder="0.00"
                  className="block min-h-[48px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-9 pr-4 text-base font-bold text-ink tabular-nums placeholder:font-normal placeholder:text-ink-subtle focus:border-brand"
                />
              </div>
              {amountError ? (
                <p id="transfer-amount-error" className="mt-1.5 text-xs font-medium text-danger-text">
                  {amountError}
                </p>
              ) : (
                <p id="transfer-amount-hint" className="mt-1.5 text-xs text-ink-muted">
                  Minimum ₱1.00, maximum ₱1,000,000.00 (up to 2 decimal places).
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="transfer-note"
                  className="block text-sm font-semibold text-ink-secondary"
                >
                  Note (optional)
                </label>
                <span
                  className={`text-xs tabular-nums ${
                    note.trim().length > MAX_NOTE_LENGTH ? 'font-semibold text-danger-text' : 'text-ink-muted'
                  }`}
                >
                  {note.trim().length}/{MAX_NOTE_LENGTH}
                </span>
              </div>
              <textarea
                id="transfer-note"
                name="note"
                rows={2}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (noteError) setNoteError(null);
                }}
                aria-invalid={Boolean(noteError)}
                aria-describedby={noteError ? 'transfer-note-error' : undefined}
                placeholder="e.g. Dinner split"
                className="mt-1.5 block w-full resize-none rounded-lg border border-border-control bg-surface-card px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand"
              />
              {noteError ? (
                <p id="transfer-note-error" className="mt-1.5 text-xs font-medium text-danger-text">
                  {noteError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover active:bg-brand-deep"
            >
              <span>Continue</span>
            </button>
          </form>
        </section>
      ) : null}

      {submitting && pendingAmount ? (
        <TransactionFlowStage
          mode="transfer"
          phase="processing"
          amount={pendingAmount.normalizedAmount}
          accountLast4={recipient?.accountNumber.slice(-4) ?? '0000'}
          recipientName={recipient?.recipientName}
        />
      ) : null}

      {step === 'receipt' && receipt ? (
        <section
          aria-label="Transfer receipt"
          className="animate-stagger-1 space-y-5 rounded-3xl border border-brand-border bg-surface-card p-5 shadow-sm sm:p-6"
        >
          <TransactionFlowStage
            mode="transfer"
            phase="success"
            amount={receipt.amount}
            accountLast4={receipt.counterpartyAccountNumber?.slice(-4) ?? recipient?.accountNumber.slice(-4) ?? '0000'}
            recipientName={receipt.counterpartyName ?? recipient?.recipientName}
          />
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-ink">Transfer Complete</h2>
            <p className="mt-1 text-sm font-medium text-brand">{receipt.wittyMessage}</p>
          </div>

          <dl className="mt-6 divide-y divide-border rounded-xl border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">Reference Number</dt>
              <dd className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-ink tabular-nums">
                  {receipt.referenceNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReference}
                  aria-label="Copy reference number"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-white text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink"
                >
                  {copiedRef ? (
                    <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">Recipient</dt>
              <dd className="text-right text-sm font-bold text-ink">
                {receipt.counterpartyName ?? recipient?.recipientName ?? 'Recipient'}
              </dd>
            </div>

            {receipt.counterpartyAccountNumber ? (
              <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                <dt className="text-xs font-semibold text-ink-muted">Account Number</dt>
                <dd className="font-mono text-sm font-semibold text-ink tabular-nums">
                  {receipt.counterpartyAccountNumber}
                </dd>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">Amount Sent</dt>
              <dd className="text-base font-extrabold text-ink tabular-nums">
                -{formatPhp(receipt.amount)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">New Balance</dt>
              <dd className="text-base font-extrabold text-brand tabular-nums">
                {formatPhp(receipt.balanceAfter)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">Status</dt>
              <dd>
                <span className="inline-flex rounded-full border border-brand-border bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand">
                  {receipt.status}
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">Date &amp; Time</dt>
              <dd className="text-sm font-medium text-ink">
                {formatManilaDateTime(receipt.createdAt)}
              </dd>
            </div>

            {receipt.note ? (
              <div className="flex items-start justify-between gap-4 px-4 py-3.5">
                <dt className="shrink-0 text-xs font-semibold text-ink-muted">Note</dt>
                <dd className="text-right text-sm text-ink-secondary">{receipt.note}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleStartOver}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              <span>Send Another Transfer</span>
            </button>
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg border border-border-control bg-surface-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-slate-100"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </section>
      ) : null}

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Transfer"
        description={
          recipient && pendingAmount
            ? isProjectedNegative
              ? `Send ${formatCentsAsPhp(pendingAmount.cents)} to ${recipient.recipientName} (${
                  recipient.accountNumber
                }). Warning: current balance is ${formatCentsAsPhp(
                  currentBalanceCents,
                )}, which is short by ${formatCentsAsPhp(-remainingCents)}.`
              : `Send ${formatCentsAsPhp(pendingAmount.cents)} to ${recipient.recipientName} (${
                  recipient.accountNumber
                }). Remaining balance after transfer: ${formatCentsAsPhp(remainingCents)}.`
            : 'Confirm transfer details.'
        }
        wittyNote="Double-check the recipient name and account number before sending."
        confirmLabel="Confirm Transfer"
        loading={submitting}
        onConfirm={() => void handleConfirmTransfer()}
        onCancel={() => {
          if (!submitting) {
            setConfirmOpen(false);
          }
        }}
      />

      {user?.accountNumber ? (
        <MyQrModal
          open={myQrOpen}
          accountNumber={user.accountNumber}
          holderName={user.fullName}
          onClose={() => setMyQrOpen(false)}
        />
      ) : null}

      <ScanQrModal
        open={scanQrOpen}
        onClose={() => setScanQrOpen(false)}
        onScanned={(payload) => {
          setScanQrOpen(false);
          if (payload.amount) {
            setAmountInput(payload.amount);
          }
          if (payload.note) {
            setNote(payload.note);
          }
          void lookupAccountNumber(payload.accountNumber);
        }}
      />
    </div>
  );
}
