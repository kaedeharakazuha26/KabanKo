import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { Check, Copy, Download, QrCode, X } from 'lucide-react';
import kabankoLogoMark from '../assets/kabanko-logo-mark.png';
import { useToast } from '../context/ToastContext';
import { copyToClipboard, formatPhp, MAX_NOTE_LENGTH, validateTransactionAmount } from '../lib/format';
import { buildKabanKoQrUrl } from '../lib/qr';

export interface MyQrModalProps {
  open: boolean;
  accountNumber: string;
  holderName: string;
  onClose: () => void;
}

export function MyQrModal({ open, accountNumber, holderName, onClose }: MyQrModalProps) {
  const { showToast } = useToast();
  const titleId = useId();
  const amountId = useId();
  const noteId = useId();
  const qrWrapperRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  const [includeRequest, setIncludeRequest] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const amountCheck = useMemo(() => {
    if (!includeRequest || !amountInput.trim()) {
      return { valid: true as const, normalizedAmount: undefined, error: undefined };
    }
    return validateTransactionAmount(amountInput);
  }, [includeRequest, amountInput]);

  const qrUrl = useMemo(
    () =>
      buildKabanKoQrUrl({
        accountNumber,
        amount: includeRequest && amountCheck.valid ? amountCheck.normalizedAmount : undefined,
        note: includeRequest ? noteInput : undefined,
      }),
    [accountNumber, includeRequest, amountCheck.valid, amountCheck.normalizedAmount, noteInput],
  );

  if (!open) {
    return null;
  }

  const handleCopyLink = async () => {
    const copied = await copyToClipboard(qrUrl);
    if (copied) {
      setCopiedLink(true);
      showToast('KabanKo pay link copied.', 'Share it to receive funds.', 'success');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } else {
      showToast('Could not copy link.', 'Try downloading the QR image instead.', 'error');
    }
  };

  const handleDownloadPng = () => {
    const qrCanvas = qrWrapperRef.current?.querySelector('canvas');
    if (!qrCanvas) {
      showToast('QR code not ready yet.', 'Please try again.', 'error');
      return;
    }

    const width = 760;
    const height = 980;
    const card = document.createElement('canvas');
    card.width = width;
    card.height = height;
    const ctx = card.getContext('2d');
    if (!ctx) return;

    // Deep forest header gradient card background
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#0c2e22');
    bg.addColorStop(0.6, '#144330');
    bg.addColorStop(1, '#091f17');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle lime corner glow
    const glow = ctx.createRadialGradient(width * 0.85, 90, 20, width * 0.85, 90, 260);
    glow.addColorStop(0, 'rgba(217, 249, 112, 0.25)');
    glow.addColorStop(1, 'rgba(217, 249, 112, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Brand heading
    ctx.fillStyle = '#d9f970';
    ctx.font = 'bold 28px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KabanKo QR Pay', width / 2, 74);

    ctx.fillStyle = 'rgba(232, 255, 242, 0.85)';
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Scan to send funds instantly', width / 2, 108);

    // Crisp white quiet-zone container for the QR code
    const boxSize = 520;
    const boxX = (width - boxSize) / 2;
    const boxY = 148;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxSize, boxSize, 36);
    ctx.fill();

    // Draw QR canvas inside with quiet zone
    const qrPad = 42;
    ctx.drawImage(qrCanvas, boxX + qrPad, boxY + qrPad, boxSize - qrPad * 2, boxSize - qrPad * 2);

    // Holder name & mobile number
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(holderName, width / 2, 740);

    ctx.fillStyle = '#d9f970';
    ctx.font = 'bold 30px Consolas, monospace';
    ctx.fillText(accountNumber, width / 2, 790);

    if (includeRequest && amountCheck.valid && amountCheck.normalizedAmount) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Requested: ${formatPhp(amountCheck.normalizedAmount)}`, width / 2, 850);
    }
    if (includeRequest && noteInput.trim()) {
      ctx.fillStyle = 'rgba(216, 245, 229, 0.82)';
      ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(noteInput.trim().slice(0, 48), width / 2, 892);
    }

    ctx.fillStyle = 'rgba(216, 245, 229, 0.55)';
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Your kaban, your rules. · kabanko.vercel.app', width / 2, 944);

    const link = document.createElement('a');
    link.download = `KabanKo-QR-${accountNumber}.png`;
    link.href = card.toDataURL('image/png');
    link.click();
    showToast('QR code downloaded!', `Saved as KabanKo-QR-${accountNumber}.png`, 'success');
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-popover animate-modal-enter relative z-10 flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="acre-forest-hero flex items-start justify-between gap-3 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#d9f970]/20 text-[#d9f970] ring-1 ring-[#d9f970]/35">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="text-lg font-extrabold tracking-tight">
                My KabanKo QR
              </h2>
              <p className="text-xs text-emerald-100/80">
                Let friends scan to send you funds instantly.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            data-no-lift
            onClick={onClose}
            aria-label="Close QR dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-emerald-100 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {/* QR Card Preview */}
          <div className="flex flex-col items-center rounded-3xl border border-emerald-200/75 bg-white p-5 text-center shadow-sm dark:border-white/15 dark:bg-white">
            <div ref={qrWrapperRef} className="rounded-2xl bg-white p-2">
              <QRCodeCanvas
                value={qrUrl}
                size={212}
                level="H"
                marginSize={2}
                bgColor="#ffffff"
                fgColor="#0c2e22"
                imageSettings={{
                  src: kabankoLogoMark,
                  height: 40,
                  width: 40,
                  excavate: true,
                }}
              />
            </div>

            <p className="mt-3 text-base font-extrabold text-[#0c2e22]">{holderName}</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-[#1f6b36] tabular-nums">
              {accountNumber}
            </p>
            {includeRequest && amountCheck.valid && amountCheck.normalizedAmount ? (
              <p className="mt-2 inline-flex rounded-full bg-[#e8f8ed] px-3 py-1 text-xs font-extrabold text-[#0c2e22] tabular-nums">
                Requested: {formatPhp(amountCheck.normalizedAmount)}
              </p>
            ) : null}
            {includeRequest && noteInput.trim() ? (
              <p className="mt-1 max-w-[260px] truncate text-xs text-[#4b5e54]">
                &ldquo;{noteInput.trim()}&rdquo;
              </p>
            ) : null}
          </div>

          {/* Optional Request Amount & Note */}
          <div className="rounded-2xl border border-border/80 bg-surface/75 p-3.5">
            <label className="flex items-center justify-between gap-3 text-xs font-bold text-ink">
              <span>Request a specific amount &amp; note</span>
              <input
                type="checkbox"
                checked={includeRequest}
                onChange={(e) => setIncludeRequest(e.target.checked)}
                className="h-4 w-4 accent-[#1f6b36]"
              />
            </label>

            {includeRequest ? (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor={amountId} className="block text-[11px] font-semibold text-ink-muted">
                    Amount (PHP)
                  </label>
                  <input
                    id={amountId}
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="250.00"
                    className="mt-1 block min-h-[38px] w-full rounded-xl border border-border-control bg-white px-3 text-sm font-semibold text-ink tabular-nums focus:border-brand focus:outline-none"
                  />
                  {!amountCheck.valid && amountCheck.error ? (
                    <p className="mt-1 text-[10px] font-medium text-danger-text">
                      {amountCheck.error}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label htmlFor={noteId} className="block text-[11px] font-semibold text-ink-muted">
                    Note (optional)
                  </label>
                  <input
                    id={noteId}
                    type="text"
                    maxLength={MAX_NOTE_LENGTH}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ambag sa lunch"
                    className="mt-1 block min-h-[38px] w-full rounded-xl border border-border-control bg-white px-3 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            ) : null}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="glass-pill inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-ink transition-colors hover:border-brand"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-brand" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'Copied link' : 'Copy Pay Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="btn-kabanko-gradient inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download QR</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
