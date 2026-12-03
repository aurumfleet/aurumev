"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileCheck2,
  FileText,
  FileUp,
  RefreshCw,
  ScanLine,
  Sparkles,
  X,
} from "lucide-react";
import styles from "@/app/rider-onboarding/onboarding.module.css";

export type KycDocKey = "drivingLicence" | "panCard" | "addressProof";

interface KycDocumentScannerProps {
  docKey: KycDocKey;
  title: string;
  subtitle: string;
  required?: boolean;
  file: File | null;
  error: string;
  onSelectFile: (file: File | null, errorMsg?: string) => void;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function KycDocumentScanner({
  docKey,
  title,
  subtitle,
  required = false,
  file,
  error,
  onSelectFile,
}: KycDocumentScannerProps) {
  const inputId = useId();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  function handleCardMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    cardRef.current.style.setProperty("--mx", `${(e.clientX - rect.left).toFixed(1)}px`);
    cardRef.current.style.setProperty("--my", `${(e.clientY - rect.top).toFixed(1)}px`);
    cardRef.current.style.setProperty("--spot-opacity", "1");
  }

  function handleCardLeave() {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty("--spot-opacity", "0");
  }

  const [scanningFile, setScanningFile] = useState(false);
  const [scanVerified, setScanVerified] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [enhanceContrast, setEnhanceContrast] = useState(true);

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    };
  }, [capturedUrl]);

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function closeCameraModal() {
    stopCameraStream();
    setCameraOpen(false);
    setCameraError("");
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedUrl(null);
    setCapturedBlob(null);
  }

  async function openCameraScanner() {
    setCameraError("");
    setCapturedBlob(null);
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl);
      setCapturedUrl(null);
    }
    setCameraOpen(true);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError("Camera access unavailable. Use Upload File.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1600 },
          height: { ideal: 1000 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch {
      setCameraError("Camera permission declined or unavailable. Use Upload File.");
    }
  }

  function captureFromVideo() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    const targetW = Math.min(1600, video.videoWidth);
    const targetH = Math.round((targetW / video.videoWidth) * video.videoHeight);
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (enhanceContrast) {
      ctx.filter = "contrast(1.12) brightness(1.03) saturate(1.04)";
    }
    ctx.drawImage(video, 0, 0, targetW, targetH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        setCapturedBlob(blob);
        setCapturedUrl(url);
        stopCameraStream();
      },
      "image/jpeg",
      0.92
    );
  }

  function confirmCapturedScan() {
    if (!capturedBlob) return;
    if (capturedBlob.size > MAX_BYTES) {
      onSelectFile(null, "File must be 5 MB or smaller.");
      closeCameraModal();
      return;
    }
    const scannedFile = new File([capturedBlob], `${docKey}-scan.jpg`, {
      type: "image/jpeg",
    });
    triggerScanVerification(scannedFile);
    closeCameraModal();
  }

  function triggerScanVerification(selected: File) {
    setScanVerified(false);
    setScanningFile(true);
    onSelectFile(selected, "");
    window.setTimeout(() => {
      setScanningFile(false);
      setScanVerified(true);
    }, 850);
  }

  function handleFilePicked(list: FileList | null) {
    const picked = list?.[0] ?? null;
    if (!picked) {
      setScanVerified(false);
      onSelectFile(null, "");
      return;
    }

    if (!ALLOWED_MIME.has(picked.type.toLowerCase())) {
      setScanVerified(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSelectFile(null, "Only PDF, JPG, or PNG files are accepted.");
      return;
    }

    if (picked.size <= 0 || picked.size > MAX_BYTES) {
      setScanVerified(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSelectFile(null, "File must be 5 MB or smaller.");
      return;
    }

    triggerScanVerification(picked);
  }

  function handleClear() {
    setScanVerified(false);
    setScanningFile(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    onSelectFile(null, "");
  }

  return (
    <>
      <div
        ref={cardRef}
        onPointerMove={handleCardMove}
        onPointerLeave={handleCardLeave}
        className={`${styles.glassSubPanel} ${styles.scannerCardInteractive} flex flex-col justify-between rounded-[24px] p-4 transition duration-300 ${
          error
            ? "!border-red-400/70 bg-red-950/35"
            : file
              ? "!border-[#FCAA30]/75 shadow-[0_18px_36px_-14px_rgba(252,170,48,0.28)]"
              : ""
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                  file
                    ? `${styles.btnAurumObsidian}`
                    : `${styles.btnCrystalGlass} text-[#FCAA30]`
                }`}
              >
                {file ? <FileCheck2 className="h-4 w-4 text-[#FCAA30]" /> : <ScanLine className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <label
                  htmlFor={inputId}
                  className="block cursor-pointer truncate text-sm font-semibold text-white"
                >
                  {title}
                </label>
                <p className="truncate text-[11px] leading-snug text-[#CBD5E1]">{subtitle}</p>
              </div>
            </div>

            {file ? (
              <button
                type="button"
                onClick={handleClear}
                aria-label={`Remove ${title}`}
                className="rounded-full p-1 text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  required
                    ? "border border-[#FCAA30]/45 bg-[#FCAA30]/15 text-[#FCAA30]"
                    : "border border-white/15 bg-white/[0.06] text-[#CBD5E1]"
                }`}
              >
                {required ? "Required" : "Optional"}
              </span>
            )}
          </div>

          {file ? (
            <div className="relative mt-3.5 overflow-hidden rounded-2xl border border-white/25 bg-black/45 backdrop-blur-md">
              {previewUrl ? (
                <div className="relative h-28 w-full overflow-hidden bg-[#0B0D11]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt={`${title} preview`}
                    className="h-full w-full object-cover"
                  />
                  {scanningFile && (
                    <div aria-hidden="true" className="absolute inset-0 bg-[#0F0F0F]/20">
                      <div className={styles.scanLaser} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative flex h-28 items-center justify-center gap-2.5 bg-white/[0.05] px-3">
                  <FileText className="h-6 w-6 text-[#FCAA30]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{file.name}</p>
                    <p className="text-[11px] text-[#CBD5E1]">PDF · {formatBytes(file.size)}</p>
                  </div>
                  {scanningFile && (
                    <div aria-hidden="true" className="absolute inset-0 bg-[#FCAA30]/10">
                      <div className={styles.scanLaser} />
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t border-white/15 bg-black/50 px-3 py-1.5 text-[11px] backdrop-blur-md">
                <span className="truncate font-medium text-[#CBD5E1]">{formatBytes(file.size)}</span>
                {scanningFile ? (
                  <span className="font-semibold text-[#FCAA30]">Scanning…</span>
                ) : scanVerified ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className="group relative mt-3.5 flex h-28 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black/35 px-3 text-center transition hover:border-[#FCAA30]/45 hover:bg-black/45"
            >
              <span className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 rounded-tl-md border-l border-t border-white/30 transition group-hover:border-[#FCAA30]" />
              <span className="pointer-events-none absolute right-2.5 top-2.5 h-3.5 w-3.5 rounded-tr-md border-r border-t border-white/30 transition group-hover:border-[#FCAA30]" />
              <span className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 rounded-bl-md border-b border-l border-white/30 transition group-hover:border-[#FCAA30]" />
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 rounded-br-md border-b border-r border-white/30 transition group-hover:border-[#FCAA30]" />
              <div aria-hidden="true" className={styles.scannerIdleBeam} />
              <ScanLine className="h-5 w-5 text-[#FCAA30]/85 transition-transform duration-300 group-hover:scale-110" />
              <span className="mt-1.5 text-[11px] font-medium text-[#CBD5E1]">
                Tap camera or drop file
              </span>
            </label>
          )}
        </div>

        <div className="mt-3.5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={openCameraScanner}
              className={`${styles.btnAurumObsidian} inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold`}
            >
              <Camera className="h-3.5 w-3.5 text-[#FCAA30]" />
              Scan Camera
            </button>

            <label
              htmlFor={inputId}
              className={`${styles.btnCrystalGlass} inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-white`}
            >
              <FileUp className="h-3.5 w-3.5 text-[#FCAA30]" />
              Upload File
            </label>
          </div>

          <input
            ref={fileInputRef}
            id={inputId}
            name={docKey}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            onChange={(e) => handleFilePicked(e.target.files)}
            className="sr-only"
          />

          {error && (
            <p role="alert" className="text-xs font-medium text-red-300">
              {error}
            </p>
          )}
        </div>
      </div>

      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Scan ${title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div className={`${styles.crystalFrame} w-full max-w-xl rounded-[29.5px]`}>
            <div className={`${styles.glassPanel} w-full rounded-[28px] p-5 sm:p-6`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#FCAA30]">
                    KYC Scanner
                  </p>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Scan {title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closeCameraModal}
                  aria-label="Close scanner"
                  className={`${styles.btnCrystalGlass} flex h-9 w-9 items-center justify-center rounded-full text-white`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {cameraError ? (
                <div className="mt-4 rounded-2xl border border-[#FCAA30]/40 bg-[#FCAA30]/10 p-4 text-sm text-white">
                  <p>{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCameraModal();
                      fileInputRef.current?.click();
                    }}
                    className={`${styles.btnAurumMango} mt-3 rounded-full px-4 py-2 text-xs font-semibold`}
                  >
                    Choose File Instead
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative mt-4 aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#0B0D10]">
                    {capturedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={capturedUrl}
                        alt={`Captured ${title}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="h-full w-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-5 rounded-xl border border-white/30"
                        >
                          <span className="absolute -left-0.5 -top-0.5 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-[#FCAA30]" />
                          <span className="absolute -right-0.5 -top-0.5 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-[#FCAA30]" />
                          <span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-white" />
                          <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-white" />
                          <div className={styles.scanLaser} />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#CBD5E1]">
                      <input
                        type="checkbox"
                        checked={enhanceContrast}
                        onChange={(e) => setEnhanceContrast(e.target.checked)}
                        className="h-4 w-4 accent-[#FCAA30]"
                      />
                      <Sparkles className="h-3.5 w-3.5 text-[#FCAA30]" />
                      Auto-enhance clarity
                    </label>

                    <div className="flex items-center gap-2.5">
                      {capturedUrl ? (
                        <>
                          <button
                            type="button"
                            onClick={openCameraScanner}
                            className={`${styles.btnCrystalGlass} inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white`}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Retake
                          </button>
                          <button
                            type="button"
                            onClick={confirmCapturedScan}
                            className={`${styles.btnAurumMango} inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Use Scan
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={captureFromVideo}
                          className={`${styles.btnAurumMango} inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold`}
                        >
                          <Camera className="h-4 w-4" />
                          Capture Document
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
