import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Loader2, RotateCcw, X } from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { formatPhp } from '../lib/format';
import type { AdminTransactionDto, ExtractedApiError } from '../types/api';

const MAX_REASON_LENGTH = 160;

export interface ReverseTransactionModalProps {
  transaction: AdminTransactionDto | null;
  reportId?: number;
  onClose: () => void;
  onReversed: (reversalTx: AdminTransactionDto) => void;
}

export function ReverseTransactionModal({
  transaction,
  reportId,
  onClose,
  onReversed,
}: ReverseTransactionModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const reasonId = useId();
  const reasonInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const loadingRef = useRef(false);

  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ExtractedApiError | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    loadingRef.current = submitting;
  }, [submitting]);

  useEffect(() => {
    if (!transaction) return;
    setReason('');
    setError(null);
    setSubmitting(false);

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    reasonInputRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loadingRef.current) {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [transaction]);

  if (!transaction) {
    return null;
  }

  const isCashIn = transaction.type === 'CASH_IN';

  const handleConfirm = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const trimmedReason = reason.trim();
      const payload: { reason?: string; reportId?: number } = {};
      if (trimmedReason) {
        payload.reason = trimmedReason;
      }
      if (reportId !== undefined) {
        payload.reportId = reportId;
      }
      const { data } = await api.post<AdminTransactionDto>(
        `/admin/transactions/${encodeURIComponent(transaction.referenceNumber)}/reverse`,
        payload,
      );
      onReversed(data);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
        onClick={() => {
          if (!submitting) {
            onClose();
          }
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="animate-modal-enter relative z-10 w-full max-w-md rounded-3xl border border-amber-200/80 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-amber-800">
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="text-lg font-extrabold text-ink">
                Reverse Transaction
              </h2>
              <p className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
                {transaction.referenceNumber}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-slate-100 hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p id={descriptionId} className="mt-3 text-sm leading-relaxed text-ink-secondary">
          {isCashIn
            ? 'This appends a compensating REVERSAL debit to remove the cash-in amount from the customer account.'
            : 'This appends a compensating REVERSAL entry debiting the recipient and crediting the original sender.'}
          {reportId !== undefined ? ' The linked problem report will be marked Resolved.' : ''}
        </p>

        <dl className="mt-4 space-y-2 rounded-2xl border border-emerald-100 bg-surface p-3.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">Amount</dt>
            <dd className="text-sm font-black text-ink tabular-nums">
              {formatPhp(transaction.amount)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">Sender</dt>
            <dd className="truncate font-semibold text-ink">
              {isCashIn ? 'System Cash-In' : transaction.sourceOwnerName || 'Unknown'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">Recipient</dt>
            <dd className="truncate font-semibold text-ink">{transaction.destinationOwnerName}</dd>
          </div>
        </dl>

        <div className="mt-4">
          <label htmlFor={reasonId} className="block text-xs font-bold text-ink-secondary">
            Reason (optional)
          </label>
          <input
            ref={reasonInputRef}
            id={reasonId}
            type="text"
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={submitting}
            placeholder="e.g. Wrong recipient confirmed via ticket"
            className="mt-1.5 block min-h-[42px] w-full rounded-xl border border-border-control bg-white px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand disabled:opacity-60"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p className="font-semibold">{error.message}</p>
              {error.wittyMessage ? <p className="mt-0.5">{error.wittyMessage}</p> : null}
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-border-control bg-white px-5 text-sm font-semibold text-ink hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={submitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-amber-700 px-5 text-sm font-bold text-white transition-colors hover:bg-amber-800 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Reversing...' : 'Confirm Reversal'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
