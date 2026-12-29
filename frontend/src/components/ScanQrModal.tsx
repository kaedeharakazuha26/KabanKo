import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  Flashlight,
  FlashlightOff,
  Focus,
  ImageUp,
  Loader2,
  ScanLine,
  SwitchCamera,
  X,
  ZoomIn,
} from 'lucide-react';
import { parseKabanKoQrPayload, type KabanKoQrPayload } from '../lib/qr';

export interface ScanQrModalProps {
  open: boolean;
  onScanned: (payload: KabanKoQrPayload) => void;
  onClose: () => void;
}

type ScanMode = 'camera' | 'upload';
type FacingMode = 'environment' | 'user';

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  focusMode?: 'none' | 'manual' | 'single-shot' | 'continuous';
  zoom?: number;
  torch?: boolean;
}

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

function getBarcodeDetector(): BarcodeDetectorInstance | null {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
    return null;
  }
  try {
    const Ctor = (window as unknown as { BarcodeDetector: BarcodeDetectorConstructor })
      .BarcodeDetector;
    return new Ctor({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

const MAX_DECODE_DIM = 640;
const SCAN_INTERVAL_MS = 180;

export function ScanQrModal({ open, onScanned, onClose }: ScanQrModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handledRef = useRef(false);
  const onScannedRef = useRef(onScanned);
  const onCloseRef = useRef(onClose);

  const [mode, setMode] = useState<ScanMode>('camera');
  const [facingMode, setFacingMode] = useState<FacingMode>('environment');
  const [starting, setStarting] = useState(false);
  const [scanningFile, setScanningFile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [focusPulse, setFocusPulse] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoomValue, setZoomValue] = useState(1);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  useEffect(() => {
    onScannedRef.current = onScanned;
    onCloseRef.current = onClose;
  }, [onScanned, onClose]);

  const stopStream = () => {
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors during unmount.
        }
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const getVideoTrack = (): MediaStreamTrack | null =>
    streamRef.current?.getVideoTracks()[0] ?? null;

  const applyFocusMode = async (track: MediaStreamTrack, singleShot = false) => {
    if (typeof track.getCapabilities !== 'function' || typeof track.applyConstraints !== 'function') {
      return;
    }
    try {
      const caps = track.getCapabilities() as ExtendedTrackCapabilities;
      const modes = caps.focusMode ?? [];
      if (singleShot && modes.includes('single-shot')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'single-shot' } as ExtendedConstraintSet],
        });
        if (modes.includes('continuous')) {
          window.setTimeout(() => {
            if (streamRef.current) {
              void track
                .applyConstraints({
                  advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet],
                })
                .catch(() => {});
            }
          }, 450);
        }
        return;
      }
      if (modes.includes('continuous')) {
        await track.applyConstraints({
          advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet],
        });
      }
    } catch {
      // Optional camera constraint not supported on this device.
    }
  };

  const inspectCapabilities = (track: MediaStreamTrack) => {
    if (typeof track.getCapabilities !== 'function') {
      setZoomRange(null);
      setTorchSupported(false);
      return;
    }
    try {
      const caps = track.getCapabilities() as ExtendedTrackCapabilities;
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        const min = caps.zoom.min;
        const max = Math.min(caps.zoom.max, 4);
        const step = caps.zoom.step ?? 0.1;
        setZoomRange({ min, max, step });
        setZoomValue(min);
      } else {
        setZoomRange(null);
      }
      setTorchSupported(Boolean(caps.torch));
      setTorchOn(false);
      void applyFocusMode(track, false);
    } catch {
      setZoomRange(null);
      setTorchSupported(false);
    }
  };

  const handleDecoded = (rawText: string) => {
    if (handledRef.current) return;
    const parsed = parseKabanKoQrPayload(rawText);
    if (!parsed) {
      setError('Not a valid KabanKo QR code. Please scan a KabanKo Pay QR.');
      return;
    }
    handledRef.current = true;
    stopStream();
    onScannedRef.current(parsed);
  };

  const handleRefocus = () => {
    setFocusPulse(true);
    window.setTimeout(() => setFocusPulse(false), 600);
    const track = getVideoTrack();
    if (track) {
      void applyFocusMode(track, true);
    }
  };

  const handleZoomChange = async (nextZoom: number) => {
    setZoomValue(nextZoom);
    const track = getVideoTrack();
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      await track.applyConstraints({
        advanced: [{ zoom: nextZoom } as ExtendedConstraintSet],
      });
    } catch {
      // Ignore unsupported dynamic zoom update.
    }
  };

  const handleToggleTorch = async () => {
    const track = getVideoTrack();
    if (!track || typeof track.applyConstraints !== 'function') return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as ExtendedConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  useEffect(() => {
    if (!open) return;

    handledRef.current = false;
    setError(null);
    setMode('camera');
    setFacingMode('environment');
    setZoomRange(null);
    setTorchSupported(false);
    setTorchOn(false);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        stopStream();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      stopStream();
    };
  }, [open]);

  // Single clean getUserMedia stream + throttled native BarcodeDetector / jsQR loop.
  useEffect(() => {
    if (!open || mode !== 'camera') {
      stopStream();
      return;
    }

    let cancelled = false;
    let scanTimer: number | null = null;
    let inFlight = false;

    const start = async () => {
      setError(null);
      setStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStarting(false);
        setError('Camera is not available on this device/browser. Switch to Upload Image instead.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        stopStream();
        streamRef.current = stream;

        const video = videoRef.current;
        if (!video) {
          stopStream();
          return;
        }
        video.srcObject = stream;
        await video.play();

        const track = stream.getVideoTracks()[0];
        if (track) {
          inspectCapabilities(track);
        }

        setStarting(false);

        const detector = getBarcodeDetector();
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvasRef.current = canvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        scanTimer = window.setInterval(() => {
          if (cancelled || handledRef.current || inFlight) return;
          const v = videoRef.current;
          if (!v || v.readyState < 2 || v.videoWidth === 0 || v.videoHeight === 0) return;

          inFlight = true;
          void (async () => {
            try {
              // Fast path: hardware-accelerated native BarcodeDetector (Chrome / Edge / Android)
              if (detector) {
                const results = await detector.detect(v);
                const hit = results.find((r) => typeof r.rawValue === 'string' && r.rawValue.trim());
                if (hit?.rawValue && !cancelled) {
                  handleDecoded(hit.rawValue);
                  return;
                }
              }

              // Reliable fallback: downscaled canvas frame + lightweight jsQR (Safari / Firefox)
              if (ctx && !detector) {
                const scale = Math.min(1, MAX_DECODE_DIM / Math.max(v.videoWidth, v.videoHeight));
                const w = Math.max(1, Math.round(v.videoWidth * scale));
                const h = Math.max(1, Math.round(v.videoHeight * scale));
                if (canvas.width !== w || canvas.height !== h) {
                  canvas.width = w;
                  canvas.height = h;
                }
                ctx.drawImage(v, 0, 0, w, h);
                const imageData = ctx.getImageData(0, 0, w, h);
                const code = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
                if (code?.data && !cancelled) {
                  handleDecoded(code.data);
                }
              }
            } catch {
              // Ignore single-frame decode hiccups silently.
            } finally {
              inFlight = false;
            }
          })();
        }, SCAN_INTERVAL_MS);
      } catch {
        if (!cancelled) {
          setStarting(false);
          setError(
            'Could not access camera (permission denied or unavailable). Try the Upload Image tab instead.',
          );
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      if (scanTimer !== null) {
        window.clearInterval(scanTimer);
      }
      stopStream();
    };
  }, [open, mode, facingMode]);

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
      const bitmap = await createImageBitmap(file);
      let decoded: string | null = null;

      // Try native BarcodeDetector first
      const detector = getBarcodeDetector();
      if (detector) {
        try {
          const hits = await detector.detect(bitmap);
          decoded = hits.find((h) => h.rawValue)?.rawValue ?? null;
        } catch {
          decoded = null;
        }
      }

      // Fallback: jsQR on downscaled offscreen canvas
      if (!decoded) {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(bitmap, 0, 0, w, h);
          const imageData = ctx.getImageData(0, 0, w, h);
          const code = jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
          decoded = code?.data ?? null;
        }
      }

      bitmap.close?.();

      if (!decoded) {
        setError('Could not read a QR code from that image. Try a clearer screenshot or PNG.');
        return;
      }

      const parsed = parseKabanKoQrPayload(decoded);
      if (!parsed) {
        setError('That image does not contain a valid KabanKo QR code.');
        return;
      }

      stopStream();
      onScanned(parsed);
    } catch {
      setError('Could not open that image. Please select a valid PNG or JPG screenshot.');
    } finally {
      setScanningFile(false);
    }
  };

  const handleClose = () => {
    stopStream();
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
                Fast native QR scanning or saved image upload.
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
        <div className="space-y-3.5 overflow-y-auto p-5">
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

          {/* Direct lightweight video viewfinder */}
          <div className={mode === 'camera' ? 'space-y-2.5' : 'hidden'}>
            <div
              onClick={handleRefocus}
              className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-2xl border border-emerald-200/70 bg-black"
            >
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />

              {/* Crisp minimal corner-bracket scan reticle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-3xl border-2 border-[#d9f970]/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.34)]"
              />

              {focusPulse ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-2xl border-2 border-[#d9f970]"
                />
              ) : null}

              {starting ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-xs font-semibold text-white">
                  <Loader2 className="h-6 w-6 animate-spin text-[#d9f970]" aria-hidden="true" />
                  <span>Starting camera...</span>
                </div>
              ) : null}
            </div>

            {/* Camera controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleRefocus}
                  className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-ink hover:border-brand"
                >
                  <Focus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  <span>Refocus</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                  className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-ink hover:border-brand"
                >
                  <SwitchCamera className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  <span>Flip</span>
                </button>
              </div>

              {torchSupported ? (
                <button
                  type="button"
                  onClick={() => void handleToggleTorch()}
                  aria-pressed={torchOn}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition-colors ${
                    torchOn
                      ? 'border-amber-300 bg-amber-100 text-amber-900'
                      : 'glass-pill text-ink hover:border-brand'
                  }`}
                >
                  {torchOn ? (
                    <FlashlightOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Flashlight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{torchOn ? 'Flash Off' : 'Flash'}</span>
                </button>
              ) : null}
            </div>

            {zoomRange ? (
              <label className="glass-pill flex items-center gap-2.5 rounded-2xl px-3 py-2 text-[11px] font-bold text-ink-secondary">
                <ZoomIn className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                <span className="shrink-0">Zoom</span>
                <input
                  type="range"
                  min={zoomRange.min}
                  max={zoomRange.max}
                  step={zoomRange.step}
                  value={zoomValue}
                  onChange={(e) => void handleZoomChange(Number(e.target.value))}
                  className="h-1.5 flex-1 accent-[#1f6b36]"
                />
                <span className="w-9 text-right font-mono tabular-nums">
                  {zoomValue.toFixed(1)}x
                </span>
              </label>
            ) : null}

            <p className="text-center text-[11px] leading-relaxed text-ink-muted">
              Hold 15&ndash;25 cm away &middot; Tap preview to refocus &middot; Or use{' '}
              <strong>Upload Image</strong> for saved screenshots.
            </p>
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
