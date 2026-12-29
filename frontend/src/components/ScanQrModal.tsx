import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode, type CameraDevice } from 'html5-qrcode';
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

function getActiveVideoTrack(readerId: string): MediaStreamTrack | null {
  const video = document.querySelector<HTMLVideoElement>(`#${readerId} video`);
  const stream = video?.srcObject;
  if (!(stream instanceof MediaStream)) {
    return null;
  }
  return stream.getVideoTracks()[0] ?? null;
}

function pickPreferredCameraIndex(cameras: CameraDevice[]): number {
  if (cameras.length <= 1) return 0;
  // Prefer primary rear camera and skip fixed-focus ultra-wide / macro lenses when labeled.
  const primaryBack = cameras.findIndex((cam) => {
    const label = cam.label.toLowerCase();
    const isBack = label.includes('back') || label.includes('rear') || label.includes('environment');
    const isSecondary =
      label.includes('ultra') || label.includes('wide') || label.includes('macro') || label.includes('0.5');
    return isBack && !isSecondary;
  });
  if (primaryBack >= 0) return primaryBack;

  const anyBack = cameras.findIndex((cam) => {
    const label = cam.label.toLowerCase();
    return label.includes('back') || label.includes('rear') || label.includes('environment');
  });
  return anyBack >= 0 ? anyBack : 0;
}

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

  // Camera enhancements: lens selection, refocus pulse, zoom, torch
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [cameraIndex, setCameraIndex] = useState<number>(0);
  const [focusSupported, setFocusSupported] = useState(false);
  const [focusPulse, setFocusPulse] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoomValue, setZoomValue] = useState(1);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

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

  const applyFocusMode = async (track: MediaStreamTrack, triggerSingleShot = false) => {
    if (typeof track.getCapabilities !== 'function' || typeof track.applyConstraints !== 'function') {
      return false;
    }
    try {
      const caps = track.getCapabilities() as ExtendedTrackCapabilities;
      const modes = caps.focusMode ?? [];
      if (triggerSingleShot && modes.includes('single-shot')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' } as ExtendedConstraintSet] });
        if (modes.includes('continuous')) {
          window.setTimeout(() => {
            void track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet] }).catch(() => {});
          }, 500);
        }
        return true;
      }
      if (modes.includes('continuous')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet] });
        return true;
      }
      if (modes.includes('single-shot')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' } as ExtendedConstraintSet] });
        return true;
      }
    } catch {
      // Browser/device ignored optional focus constraint.
    }
    return false;
  };

  const inspectTrackCapabilities = async (track: MediaStreamTrack) => {
    if (typeof track.getCapabilities !== 'function') {
      return;
    }
    try {
      const caps = track.getCapabilities() as ExtendedTrackCapabilities;
      const modes = caps.focusMode ?? [];
      setFocusSupported(modes.includes('continuous') || modes.includes('single-shot'));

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

      // Immediately request continuous autofocus for crisp QR scanning.
      await applyFocusMode(track, false);
    } catch {
      // Non-fatal: scanner continues with defaults.
    }
  };

  const handleRefocus = async () => {
    setFocusPulse(true);
    window.setTimeout(() => setFocusPulse(false), 650);
    const track = getActiveVideoTrack(readerId);
    if (track) {
      await applyFocusMode(track, true);
    }
  };

  const handleZoomChange = async (nextZoom: number) => {
    setZoomValue(nextZoom);
    const track = getActiveVideoTrack(readerId);
    if (!track || typeof track.applyConstraints !== 'function') return;
    try {
      await track.applyConstraints({ advanced: [{ zoom: nextZoom } as ExtendedConstraintSet] });
    } catch {
      // Ignore unsupported dynamic zoom update.
    }
  };

  const handleToggleTorch = async () => {
    const track = getActiveVideoTrack(readerId);
    if (!track || typeof track.applyConstraints !== 'function') return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as ExtendedConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = () => {
    if (cameras.length <= 1) return;
    setCameraIndex((prev) => (prev + 1) % cameras.length);
  };

  useEffect(() => {
    if (!open) return;

    handledRef.current = false;
    setError(null);
    setMode('camera');
    setCameras([]);
    setCameraIndex(0);
    setFocusSupported(false);
    setZoomRange(null);
    setTorchSupported(false);
    setTorchOn(false);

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

  // Discover cameras once per modal open in camera mode
  useEffect(() => {
    if (!open || mode !== 'camera') return;
    let cancelled = false;
    void Html5Qrcode.getCameras()
      .then((devices) => {
        if (cancelled || devices.length === 0) return;
        setCameras(devices);
        setCameraIndex(pickPreferredCameraIndex(devices));
      })
      .catch(() => {
        // Fallback to facingMode constraint if camera enumeration is restricted.
      });
    return () => {
      cancelled = true;
    };
  }, [open, mode]);

  // Start / stop live camera stream whenever modal, mode, or selected camera changes
  useEffect(() => {
    if (!open || mode !== 'camera') {
      void stopScanner();
      return;
    }

    let cancelled = false;
    const startCamera = async () => {
      setError(null);
      setStarting(true);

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
        await stopScanner();
        const instance = new Html5Qrcode(readerId, {
          verbose: false,
          experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        });
        scannerRef.current = instance;

        const selectedDevice = cameras[cameraIndex];
        const cameraConfig = selectedDevice
          ? {
              deviceId: { exact: selectedDevice.id },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: 'environment',
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        await instance.start(
          cameraConfig,
          {
            fps: 15,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const size = Math.max(180, Math.min(260, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)));
              return { width: size, height: size };
            },
            videoConstraints: {
              ...cameraConfig,
              advanced: [{ focusMode: 'continuous' } as ExtendedConstraintSet],
            },
          },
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

        // Apply continuous autofocus + read hardware zoom/torch capabilities.
        const track = getActiveVideoTrack(readerId);
        if (track && !cancelled) {
          await inspectTrackCapabilities(track);
        }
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
  }, [open, mode, readerId, cameras, cameraIndex]);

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

          {/* Camera Container */}
          <div className={mode === 'camera' ? 'space-y-2.5' : 'hidden'}>
            <div
              onClick={() => void handleRefocus()}
              className="relative min-h-[260px] cursor-pointer overflow-hidden rounded-2xl border border-emerald-200/70 bg-black/90"
            >
              <div id={readerId} className="w-full" />

              {focusPulse ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-2xl border-2 border-[#d9f970]"
                />
              ) : null}

              {starting ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-xs font-semibold text-white">
                  <Loader2 className="h-6 w-6 animate-spin text-[#d9f970]" aria-hidden="true" />
                  <span>Starting camera &amp; autofocus...</span>
                </div>
              ) : null}
            </div>

            {/* Camera Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleRefocus()}
                  title={focusSupported ? 'Tap to refocus lens' : 'Re-apply autofocus'}
                  className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-ink hover:border-brand"
                >
                  <Focus className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  <span>Refocus</span>
                </button>

                {cameras.length > 1 ? (
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    className="glass-pill inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-[11px] font-bold text-ink hover:border-brand"
                  >
                    <SwitchCamera className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    <span>Switch lens</span>
                  </button>
                ) : null}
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
              Hold 15&ndash;25 cm away &middot; Tap preview to refocus &middot; If blurry, try{' '}
              <strong>Switch lens</strong> or <strong>Upload Image</strong>.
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
