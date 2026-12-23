import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  PlusCircle,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';
import { TransactionFlowStage } from '../../components/TransactionFlowStage';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractApiError } from '../../lib/api';
import {
  copyToClipboard,
  formatCentsAsPhp,
  formatManilaDateTime,
  formatPhp,
  MAX_NOTE_LENGTH,
  parseMoneyToCents,
  validateTransactionAmount,
} from '../../lib/format';
import type { ExtractedApiError, TransactionReceipt } from '../../types/api';

const PRESET_AMOUNTS = [
  { label: '₱100', value: '100' },
  { label: '₱500', value: '500' },
  { label: '₱1,000', value: '1000' },
  { label: '₱5,000', value: '5000' },
] as const;

export function CashInPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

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

  useEffect(() => {
    void refreshUser().catch(() => {
      // Keep current session state if background balance refresh fails.
    });
  }, [refreshUser]);

  const currentBalanceCents = parseMoneyToCents(user?.balance) ?? 0n;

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

  const handleConfirmCashIn = async () => {
    if (!pendingAmount) return;
    setSubmitting(true);
    setApiError(null);

    const trimmedNote = note.trim();
    try {
      const { data } = await api.post<TransactionReceipt>('/customer/cash-in', {
        amount: pendingAmount.normalizedAmount,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });

      setConfirmOpen(false);
      setReceipt(data);
      showToast('Cash-in successful.', data.wittyMessage, 'success');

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

  const handleReset = () => {
    setReceipt(null);
    setAmountInput('');
    setNote('');
    setAmountError(null);
    setNoteError(null);
    setApiError(null);
    setPendingAmount(null);
    setCopiedRef(false);
  };

  const estimatedNewBalance = pendingAmount
    ? formatCentsAsPhp(currentBalanceCents + pendingAmount.cents)
    : formatCentsAsPhp(currentBalanceCents);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Cash In</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Instant simulated PHP deposit directly into your kaban.
        </p>
      </header>

      {submitting && pendingAmount ? (
        <TransactionFlowStage
          mode="cashin"
          phase="processing"
          amount={pendingAmount.normalizedAmount}
          accountLast4={user?.accountNumber?.slice(-4) ?? '0000'}
        />
      ) : receipt ? (
        <section
          aria-label="Cash in receipt"
          className="animate-stagger-1 space-y-5 rounded-3xl border border-brand-border bg-surface-card p-5 shadow-sm sm:p-6"
        >
          <TransactionFlowStage
            mode="cashin"
            phase="success"
            amount={receipt.amount}
            accountLast4={user?.accountNumber?.slice(-4) ?? '0000'}
          />
          <div className="text-center">
            <h2 className="text-xl font-extrabold text-ink">Cash In Complete</h2>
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
              <dt className="text-xs font-semibold text-ink-muted">Amount Added</dt>
              <dd className="text-base font-extrabold text-brand tabular-nums">
                +{formatPhp(receipt.amount)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-semibold text-ink-muted">New Balance</dt>
              <dd className="text-base font-extrabold text-ink tabular-nums">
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
              onClick={handleReset}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Cash In Again</span>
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
      ) : (
        <section className="card-soft-solid rounded-3xl p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-brand-border bg-brand-soft px-4 py-3.5">
            <span className="text-xs font-semibold tracking-wide text-brand uppercase">
              Current Balance
            </span>
            <span className="text-lg font-extrabold text-brand tabular-nums">
              {formatPhp(user?.balance ?? 0)}
            </span>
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
              <p className="text-sm font-semibold text-ink-secondary">Quick amounts</p>
              <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {PRESET_AMOUNTS.map((preset) => {
                  const isSelected = amountInput.trim() === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setAmountInput(preset.value);
                        setAmountError(null);
                        setApiError(null);
                      }}
                      className={`min-h-[44px] rounded-lg border px-3 text-sm font-bold tabular-nums transition-colors ${
                        isSelected
                          ? 'border-brand bg-brand text-white'
                          : 'border-border-control bg-surface-card text-ink hover:border-brand hover:bg-brand-soft hover:text-brand'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="cashin-amount"
                className="block text-sm font-semibold text-ink-secondary"
              >
                Amount (PHP)
              </label>
              <div className="relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-ink-muted"
                >
                  ₱
                </span>
                <input
                  id="cashin-amount"
                  name="amount"
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(event) => {
                    setAmountInput(event.target.value);
                    if (amountError) setAmountError(null);
                  }}
                  aria-invalid={Boolean(amountError)}
                  aria-describedby={amountError ? 'cashin-amount-error' : 'cashin-amount-hint'}
                  placeholder="0.00"
                  className="block min-h-[48px] w-full rounded-lg border border-border-control bg-surface-card py-2 pl-9 pr-4 text-base font-bold text-ink tabular-nums placeholder:font-normal placeholder:text-ink-subtle focus:border-brand"
                />
              </div>
              {amountError ? (
                <p id="cashin-amount-error" className="mt-1.5 text-xs font-medium text-danger-text">
                  {amountError}
                </p>
              ) : (
                <p id="cashin-amount-hint" className="mt-1.5 text-xs text-ink-muted">
                  Minimum ₱1.00, maximum ₱1,000,000.00 (up to 2 decimal places).
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cashin-note"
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
                id="cashin-note"
                name="note"
                rows={2}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (noteError) setNoteError(null);
                }}
                aria-invalid={Boolean(noteError)}
                aria-describedby={noteError ? 'cashin-note-error' : undefined}
                placeholder="e.g. Monthly budget top-up"
                className="mt-1.5 block w-full resize-none rounded-lg border border-border-control bg-surface-card px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand"
              />
              {noteError ? (
                <p id="cashin-note-error" className="mt-1.5 text-xs font-medium text-danger-text">
                  {noteError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-hover active:bg-brand-deep"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Cash In</span>
            </button>
          </form>
        </section>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Cash In"
        description={
          pendingAmount
            ? `Deposit ${formatCentsAsPhp(pendingAmount.cents)} into account ${
                user?.accountNumber ?? 'your kaban'
              }. Estimated balance update: ${formatCentsAsPhp(
                currentBalanceCents,
              )} → ${estimatedNewBalance}.`
            : 'Confirm your simulated deposit.'
        }
        wittyNote="Simulated PHP only. No actual wallet gets lighter."
        confirmLabel="Confirm Cash In"
        loading={submitting}
        onConfirm={() => void handleConfirmCashIn()}
        onCancel={() => {
          if (!submitting) {
            setConfirmOpen(false);
          }
        }}
      />
    </div>
  );
}
