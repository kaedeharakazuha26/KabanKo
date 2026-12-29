import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, ImageUp, Loader2, ScanLine, X } from 'lucide-react';
import { parseKabanKoQrPayload, type KabanKoQrPayload } from '../lib/qr';

export interface ScanQrModalProps {
  open: boolean;
  onScanned: (payload: KabanKoQrPayload) => void;
  onClose: () => void;
}

type ScanMode = 'camera' | 'upload';

export function ScanQrModal({ open, onScanned, onClose }: ScanQrModalProps) {
  const titleId = useId();
  const readerId = `kabanko-qr-reader-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef(false);
  const onScannedRef = useRef(onScanned);
  const onCloseRef = useRef(onClose);

  const [mode, setMode] = useState<ScanMode>('camera');
  const [starting, setStarting] = useState(false);
  const [scanningFile, setScanningFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onScannedRef.current = onScanned;
    onCloseRef.current = onClose;
  }, [onScanned, onClose]);

  const stopScanner = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors when stream was never active or already stopped.
    }
  };

  useEffect(() => {
    if (!open) return;

    handledRef.current = false;
    setError(null);
    setMode('camera');

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        void stopScanner();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      void stopScanner();
    };
  }, [open]);

  // Start / stop live camera stream whenever modal is open in camera mode
  useEffect(() => {
    if (!open || mode !== 'camera') {
      void stopScanner();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      setError(null);
      setStarting(true);

      // Give React one paint cycle to mount the reader container div.
      await new Promise((resolve) => window.setTimeout(resolve, 40));
      if (cancelled) return;

      const element = document.getElementById(readerId);
      if (!element) {
        setStarting(false);
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setError('Camera is not available on this device/browser. Switch to Upload Image instead.');
        return;
      }

      try {
        const instance = new Html5Qrcode(readerId);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (handledRef.current) return;
            const parsed = parseKabanKoQrPayload(decodedText);
            if (!parsed) {
              setError('Not a valid KabanKo QR code. Please scan a KabanKo Pay QR.');
              return;
            }
            handledRef.current = true;
            void stopScanner().finally(() => {
              onScannedRef.current(parsed);
            });
          },
          () => {
            // Frame had no QR code — ignore silently while scanning.
          },
        );
      } catch {
        if (!cancelled) {
          setError(
            'Could not access camera (permission denied or no webcam found). Try the Upload Image tab instead.',
          );
        }
      } finally {
        if (!cancelled) {
          setStarting(false);
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      void stopScanner();
    };
  }, [open, mode, readerId]);

  if (!open) {
    return null;
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setScanningFile(true);
    try {
      await stopScanner();
      const reader = new Html5Qrcode(readerId);
      const decodedText = await reader.scanFile(file, false);
      reader.clear();

      const parsed = parseKabanKoQrPayload(decodedText);
      if (!parsed) {
        setError('That image does not contain a valid KabanKo QR code.');
        return;
      }
      onScanned(parsed);
    } catch {
      setError('Could not read a QR code from that image. Try a clearer screenshot or PNG.');
    } finally {
      setScanningFile(false);
    }
  };

  const handleClose = () => {
    void stopScanner();
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
        onClick={handleClose}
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
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="text-lg font-extrabold tracking-tight">
                Scan KabanKo QR
              </h2>
              <p className="text-xs text-emerald-100/80">
                Point your camera or upload a saved QR image.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            data-no-lift
            onClick={handleClose}
            aria-label="Close scanner dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-emerald-100 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="QR scan method"
            className="glass-pill grid grid-cols-2 rounded-2xl p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'camera'}
              onClick={() => {
                setError(null);
                setMode('camera');
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'camera'
                  ? 'bg-[#0c2e22] text-[#d9f970] shadow-xs dark:bg-[#d9f970] dark:text-[#0c2e22]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Live Camera</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              onClick={() => {
                setError(null);
                setMode('upload');
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'upload'
                  ? 'bg-[#0c2e22] text-[#d9f970] shadow-xs dark:bg-[#d9f970] dark:text-[#0c2e22]'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <ImageUp className="h-4 w-4" aria-hidden="true" />
              <span>Upload Image</span>
            </button>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-danger-border bg-danger-bg px-3.5 py-2.5 text-xs text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              <p className="font-medium leading-relaxed">{error}</p>
            </div>
          ) : null}

          {/* Camera Container (always mounted so Html5Qrcode scanFile can also attach cleanly) */}
          <div
            className={
              mode === 'camera'
                ? 'relative min-h-[260px] overflow-hidden rounded-2xl border border-emerald-200/70 bg-black/90'
                : 'hidden'
            }
          >
            <div id={readerId} className="w-full" />
            {starting ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-xs font-semibold text-white">
                <Loader2 className="h-6 w-6 animate-spin text-[#d9f970]" aria-hidden="true" />
                <span>Starting camera...</span>
              </div>
            ) : null}
          </div>

          {mode === 'upload' ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-border bg-brand-soft/45 px-6 py-10 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0c2e22] text-[#d9f970] shadow-sm dark:bg-[#d9f970] dark:text-[#0c2e22]">
                {scanningFile ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImageUp className="h-5 w-5" aria-hidden="true" />
                )}
              </span>
              <p className="mt-3 text-sm font-extrabold text-ink">
                {scanningFile ? 'Reading QR code...' : 'Choose a QR screenshot or PNG'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-ink-muted">
                Works with downloaded KabanKo QR cards or screenshots sent by friends.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
                aria-label="Upload QR code image"
              />
              <button
                type="button"
                disabled={scanningFile}
                onClick={() => fileInputRef.current?.click()}
                className="btn-kabanko-gradient mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full px-5 text-xs font-extrabold disabled:opacity-60"
              >
                <ImageUp className="h-4 w-4" aria-hidden="true" />
                <span>Select Image</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
