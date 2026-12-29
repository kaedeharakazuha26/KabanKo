import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  PlusCircle,
  Sparkles,
} from 'lucide-react';
import { ConfirmModal } from '../../components/ConfirmModal';
import { LimeDoodlePill, TornBadgeSticker } from '../../components/KabanKoStickers';
import { SplitPesoAmount } from '../../components/SplitPesoAmount';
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
  { label: '₱100', value: '100', tag: 'Snack fund' },
  { label: '₱500', value: '500', tag: 'Milk tea run' },
  { label: '₱1,000', value: '1000', tag: 'Popular' },
  { label: '₱5,000', value: '5000', tag: 'Kaban boost' },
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
  const previewValidation = validateTransactionAmount(amountInput);
  const previewNewBalanceCents =
    previewValidation.valid && previewValidation.cents !== undefined
      ? currentBalanceCents + previewValidation.cents
      : null;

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
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Bold Charcoal Hero Header */}
      <header className="relative overflow-hidden rounded-[2rem] bg-[#181818] p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <LimeDoodlePill label="TOP UP" className="!rotate-0" />
            <h1 className="pt-1 text-3xl leading-tight font-black tracking-tight sm:text-[2.15rem]">
              Cash <span className="font-serif-accent text-[#D8FF54]">In</span>
            </h1>
            <p className="text-xs font-medium text-white/65 sm:text-sm">
              Instant simulated PHP deposit directly into your kaban.
            </p>
          </div>
          <TornBadgeSticker
            lines={['ZERO', 'FEES', 'ALWAYS']}
            className="hidden sm:inline-flex"
          />
        </div>

        {/* Live Balance Strip (only during entry, avoids repeating receipt balance) */}
        {!receipt && !submitting ? (
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-white/[0.07] px-4 py-3.5">
            <div>
              <p className="text-[10px] font-black tracking-[0.14em] text-white/55 uppercase">
                Current Balance
              </p>
              <p className="mt-0.5 text-white">
                <SplitPesoAmount
                  value={user?.balance ?? 0}
                  className="text-2xl sm:text-3xl"
                  centsClassName="text-base text-[#D8FF54]"
                />
              </p>
            </div>
            {previewNewBalanceCents !== null ? (
              <div className="rounded-xl bg-[#D8FF54] px-3 py-1.5 text-right text-[#181818]">
                <p className="text-[9px] font-black tracking-wider uppercase opacity-70">
                  After Top Up
                </p>
                <p className="text-sm font-black tabular-nums">
                  {formatCentsAsPhp(previewNewBalanceCents)}
                </p>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#C575F8]/20 px-3 py-1 text-[11px] font-bold text-[#e9c4ff]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Instant credit</span>
              </span>
            )}
          </div>
        ) : null}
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
          className="neo-card animate-stagger-1 space-y-5 rounded-[2rem] p-5 sm:p-6"
        >
          <TransactionFlowStage
            mode="cashin"
            phase="success"
            amount={receipt.amount}
            accountLast4={user?.accountNumber?.slice(-4) ?? '0000'}
          />
          <div className="text-center">
            <h2 className="text-xl font-black text-ink">Cash In Complete</h2>
            <p className="mt-1 text-sm font-semibold text-[#7e22ce] dark:text-[#C575F8]">
              {receipt.wittyMessage}
            </p>
          </div>

          <dl className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-bold text-ink-muted">Reference Number</dt>
              <dd className="flex items-center gap-2">
                <span className="font-mono text-sm font-black text-ink tabular-nums">
                  {receipt.referenceNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReference}
                  aria-label="Copy reference number"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-elevated text-ink-muted transition-colors hover:bg-[#D8FF54] hover:text-[#181818]"
                >
                  {copiedRef ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-bold text-ink-muted">Amount Added</dt>
              <dd className="rounded-full bg-[#D8FF54] px-3 py-0.5 text-sm font-black text-[#181818] tabular-nums">
                +{formatPhp(receipt.amount)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-bold text-ink-muted">New Balance</dt>
              <dd className="text-base font-black text-ink tabular-nums">
                {formatPhp(receipt.balanceAfter)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-bold text-ink-muted">Status</dt>
              <dd>
                <span className="inline-flex rounded-full bg-[#181818] px-2.5 py-0.5 text-[11px] font-black text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]">
                  {receipt.status}
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <dt className="text-xs font-bold text-ink-muted">Date &amp; Time</dt>
              <dd className="text-sm font-medium text-ink">
                {formatManilaDateTime(receipt.createdAt)}
              </dd>
            </div>

            {receipt.note ? (
              <div className="flex items-start justify-between gap-4 px-4 py-3.5">
                <dt className="shrink-0 text-xs font-bold text-ink-muted">Note</dt>
                <dd className="text-right text-sm text-ink-secondary">{receipt.note}</dd>
              </div>
            ) : null}
          </dl>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleReset}
              className="btn-kabanko-gradient inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-black transition-all"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Cash In Again</span>
            </button>
            <Link
              to="/dashboard"
              className="neo-tile inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition-all"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="neo-card rounded-[2rem] p-5 sm:p-7">
          {apiError ? (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-2xl border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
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

          <form onSubmit={handleOpenConfirm} noValidate className="space-y-6">
            {/* Tactile Quick Amount Tiles */}
            <div>
              <p className="text-xs font-black tracking-[0.12em] text-ink-muted uppercase">
                Quick amounts
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 transition-all ${
                        isSelected
                          ? 'border-[#181818] bg-[#D8FF54] text-[#181818] shadow-sm dark:border-[#D8FF54]'
                          : 'border-border bg-surface text-ink hover:border-[#181818] dark:hover:border-[#D8FF54]'
                      }`}
                    >
                      <span className="text-base font-black tabular-nums">{preset.label}</span>
                      <span
                        aria-hidden="true"
                        className={`text-[10px] font-bold ${
                          isSelected ? 'text-[#181818]/75' : 'text-ink-muted'
                        }`}
                      >
                        {preset.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bold Amount Input */}
            <div>
              <label
                htmlFor="cashin-amount"
                className="block text-xs font-black tracking-[0.12em] text-ink-muted uppercase"
              >
                Amount (PHP)
              </label>
              <div className="relative mt-2">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-ink-muted"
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
                  className="block min-h-[64px] w-full rounded-2xl border-2 border-border bg-surface py-2 pl-12 pr-4 text-3xl font-black text-ink tabular-nums placeholder:font-bold placeholder:text-ink-subtle focus:border-[#181818] focus:bg-surface-elevated focus:outline-none dark:focus:border-[#D8FF54]"
                />
              </div>
              {amountError ? (
                <p id="cashin-amount-error" className="mt-1.5 text-xs font-semibold text-danger-text">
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
                  className="block text-xs font-black tracking-[0.12em] text-ink-muted uppercase"
                >
                  Note (optional)
                </label>
                <span
                  className={`text-xs font-bold tabular-nums ${
                    note.trim().length > MAX_NOTE_LENGTH ? 'text-danger-text' : 'text-ink-muted'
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
                className="mt-2 block w-full resize-none rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink placeholder:text-ink-subtle focus:border-[#181818] focus:bg-surface-elevated focus:outline-none dark:focus:border-[#D8FF54]"
              />
              {noteError ? (
                <p id="cashin-note-error" className="mt-1.5 text-xs font-semibold text-danger-text">
                  {noteError}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              className="btn-kabanko-gradient inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-black transition-all active:scale-[0.99]"
            >
              <PlusCircle className="h-4.5 w-4.5" aria-hidden="true" />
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
