import React, { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import {
  CheckCircle2,
  Camera,
  CameraOff,
  Crop,
  ImageUp,
  QrCode,
  X,
  XCircle,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { playScannerTone } from "../utils/scannerAudio";

const COPY = {
  bn: {
    title: "লাইভ QR স্ক্যানার",
    description: "ক্যামেরা, স্ক্রিন স্নিপ (+) অথবা ছবি আপলোড করে QR যাচাই করুন।",
    start: "ক্যামেরা চালু",
    stop: "ক্যামেরা বন্ধ",
    starting: "ক্যামেরা চালু হচ্ছে...",
    snipBtn: "স্ক্রিন থেকে QR সিলেক্ট (+)",
    uploadBtn: "ছবি থেকে স্ক্যান",
    snipHint: "মাউস ড্র্যাগ করে QR কোডটি সিলেক্ট করুন • বাতিল করতে Esc চাপুন",
    snipCancel: "বাতিল",
    snipUnsupported: "এই ব্রাউজারে স্ক্রিন ক্যাপচার সাপোর্ট করে না। ছবি আপলোড ব্যবহার করুন।",
    snipCancelled: "স্ক্রিন সিলেকশন বাতিল করা হয়েছে।",
    qrNotFoundInImage: "সিলেক্ট করা অংশে কোনো QR কোড পাওয়া যায়নি। আরেকটু পরিষ্কার করে সিলেক্ট করুন।",
    unavailable: "ক্যামেরা চালু করা যায়নি। স্ক্রিন স্নিপ (+) বা টোকেন পেস্ট ব্যবহার করুন।",
    manual: "ম্যানুয়াল টোকেন পেস্ট",
    placeholder: "QR টোকেন এখানে পেস্ট করুন",
    submit: "যাচাই করুন",
    busy: "যাচাই হচ্ছে...",
    queued: "অফলাইন কিউতে যোগ করা হয়েছে।",
    network: "সার্ভারের সাথে সংযোগ করা যায়নি।",
    passenger: "যাত্রী",
    seat: "সিট",
    boardedAt: "বোর্ডিং সময়",
    cameraHelp: "ক্যামেরা চালু করুন অথবা নিচের স্ক্রিন স্নিপ (+) ব্যবহার করুন।",
    codes: {
      INVALID_QR: "QR কোডটি সঠিক নয়।",
      EXPIRED_QR: "এই QR কোডের মেয়াদ শেষ।",
      ALREADY_BOARDED: "যাত্রী ইতিমধ্যে বাসে উঠেছেন।",
      TRIP_MISMATCH: "এই টিকিটটি নির্বাচিত যাত্রার নয়।",
      DATE_MISMATCH: "টিকিটের তারিখ মিলছে না।",
    },
  },
  en: {
    title: "Live QR Scanner",
    description: "Verify via camera, screen snip (+), or uploaded pass image.",
    start: "Start Camera",
    stop: "Stop Camera",
    starting: "Starting camera...",
    snipBtn: "Snip QR from Screen (+)",
    uploadBtn: "Scan Image",
    snipHint: "Drag with crosshair (+) to select the QR code • Press Esc to cancel",
    snipCancel: "Cancel",
    snipUnsupported: "Screen capture is not supported in this browser. Use Scan Image instead.",
    snipCancelled: "Screen selection cancelled.",
    qrNotFoundInImage: "No QR code detected in the selected area. Try selecting slightly wider around the QR.",
    unavailable: "Could not start camera. Use Screen Snip (+) or paste token below.",
    manual: "Manual Token Paste",
    placeholder: "Paste QR token here",
    submit: "Verify",
    busy: "Verifying...",
    queued: "Added to the offline queue.",
    network: "Could not connect to the server.",
    passenger: "Passenger",
    seat: "Seat",
    boardedAt: "Boarded at",
    cameraHelp: "Start camera or use Screen Snip (+) for side-by-side laptop demo.",
    codes: {
      INVALID_QR: "This QR code is invalid.",
      EXPIRED_QR: "This QR code has expired.",
      ALREADY_BOARDED: "This passenger has already boarded.",
      TRIP_MISMATCH: "This ticket is for a different trip.",
      DATE_MISMATCH: "The ticket date does not match.",
    },
  },
};

export default function QrScannerPanel({
  selectedTripId,
  isOfflineMode = false,
  onOfflineQueueAdd,
  onCheckInSuccess,
  lang = "bn",
}) {
  const text = COPY[lang === "en" ? "en" : "bn"];
  const scannerRef = useRef(null);
  const lockedRef = useRef(false);
  const lockTimerRef = useRef(null);
  const processingRef = useRef(false);
  const fileInputRef = useRef(null);
  const snipImgRef = useRef(null);

  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [cameraState, setCameraState] = useState("off");
  const [cameraError, setCameraError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Screen Snip Overlay state
  const [snipImage, setSnipImage] = useState(null);
  const [dragStart, setDragStart] = useState(null);
  const [dragCurrent, setDragCurrent] = useState(null);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        if (scanner.isScanning) await scanner.stop();
      } catch {}
      try {
        await scanner.clear();
      } catch {}
    }
    setCameraState("off");
  }, []);

  useEffect(() => {
    return () => {
      if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
      const scanner = scannerRef.current;
      if (scanner) {
        scanner.stop().catch(() => {}).finally(() => scanner.clear().catch(() => {}));
        scannerRef.current = null;
      }
    };
  }, []);

  // Close snip overlay on Esc key
  useEffect(() => {
    if (!snipImage) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setSnipImage(null);
        setDragStart(null);
        setDragCurrent(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [snipImage]);

  const verifyToken = useCallback(
    async (rawToken) => {
      const value = rawToken.trim();
      if (!value || !selectedTripId || processingRef.current) return;
      processingRef.current = true;
      setSubmitting(true);
      setResult(null);
      try {
        if (isOfflineMode) {
          await onOfflineQueueAdd?.(value);
          setResult({ success: true, message: text.queued });
          playScannerTone(true);
        } else {
          const { ok, data } = await apiRequest("/api/check-in/verify", {
            method: "POST",
            body: JSON.stringify({ qrToken: value, tripId: selectedTripId }),
          });
          const success = Boolean(ok && data.success);
          const codeMessage = text.codes[data.code || data.errorCode];
          const message =
            lang === "en"
              ? data.message || codeMessage || (success ? "Check-in successful." : "QR verification failed.")
              : data.messageBn || codeMessage || data.message || (success ? "চেক-ইন সফল হয়েছে।" : "QR যাচাই করা যায়নি।");
          setResult({
            success,
            message,
            booking: data.booking,
            boardedAt: data.boardedAt || data.booking?.boardedAt,
          });
          playScannerTone(success);
          if (success) onCheckInSuccess?.(data);
        }
        setToken("");
      } catch {
        setResult({ success: false, message: text.network });
        playScannerTone(false);
      } finally {
        setSubmitting(false);
        processingRef.current = false;
      }
    },
    [isOfflineMode, lang, onCheckInSuccess, onOfflineQueueAdd, selectedTripId, text]
  );

  const handleScan = useCallback(
    (decodedText) => {
      if (lockedRef.current || processingRef.current) return;
      lockedRef.current = true;
      setToken(decodedText);
      setResult(null);
      void verifyToken(decodedText);
      lockTimerRef.current = setTimeout(() => {
        lockedRef.current = false;
      }, 2500);
    },
    [verifyToken]
  );

  const startCamera = async () => {
    if (scannerRef.current || cameraState === "starting") return;
    setCameraError("");
    setCameraState("starting");
    const scanner = new Html5Qrcode("g6-qr-reader", { verbose: false });
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: (width, height) => ({
            width: Math.min(260, Math.floor(width * 0.82)),
            height: Math.min(260, Math.floor(height * 0.82)),
          }),
          aspectRatio: 1,
        },
        handleScan,
        () => {}
      );
      setCameraState("on");
    } catch {
      scannerRef.current = null;
      try {
        await scanner.clear();
      } catch {}
      setCameraState("off");
      setCameraError(text.unavailable);
    }
  };

  // Decode a QR code from any File/Blob (used by Screen Snip & Image Upload)
  const decodeQrFromFile = useCallback(
    async (file) => {
      if (!file) return;
      setResult(null);
      const fileScanner = new Html5Qrcode("g6-qr-file-decoder", { verbose: false });
      try {
        const decodedText = await fileScanner.scanFile(file, false);
        try {
          fileScanner.clear();
        } catch {}
        await verifyToken(decodedText);
      } catch {
        try {
          fileScanner.clear();
        } catch {}
        setResult({ success: false, message: text.qrNotFoundInImage });
        playScannerTone(false);
      }
    },
    [text.qrNotFoundInImage, verifyToken]
  );

  // Capture a single screen/window frame and open crosshair (+) selection overlay
  const startScreenSnip = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setResult({ success: false, message: text.snipUnsupported });
      return;
    }

    setResult(null);
    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: "never" },
        audio: false,
      });

      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();

      // Wait one paint frame so dimensions and frame pixels are ready
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      stream.getTracks().forEach((tr) => tr.stop());
      setSnipImage(canvas.toDataURL("image/png"));
      setDragStart(null);
      setDragCurrent(null);
    } catch {
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
      setResult({ success: false, message: text.snipCancelled });
    }
  };

  const getSelectionRect = () => {
    if (!dragStart || !dragCurrent) return null;
    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const w = Math.abs(dragCurrent.x - dragStart.x);
    const h = Math.abs(dragCurrent.y - dragStart.y);
    return { x, y, w, h };
  };

  const handleSnipPointerDown = (e) => {
    e.preventDefault();
    setDragStart({ x: e.clientX, y: e.clientY });
    setDragCurrent({ x: e.clientX, y: e.clientY });
  };

  const handleSnipPointerMove = (e) => {
    if (!dragStart) return;
    setDragCurrent({ x: e.clientX, y: e.clientY });
  };

  const handleSnipPointerUp = async () => {
    const rect = getSelectionRect();
    const imgEl = snipImgRef.current;
    setDragStart(null);
    setDragCurrent(null);

    if (!rect || rect.w < 16 || rect.h < 16 || !imgEl) {
      return;
    }

    const imgBounds = imgEl.getBoundingClientRect();
    const scaleX = imgEl.naturalWidth / imgBounds.width;
    const scaleY = imgEl.naturalHeight / imgBounds.height;

    const sx = Math.max(0, (rect.x - imgBounds.left) * scaleX);
    const sy = Math.max(0, (rect.y - imgBounds.top) * scaleY);
    const sw = Math.min(imgEl.naturalWidth - sx, rect.w * scaleX);
    const sh = Math.min(imgEl.naturalHeight - sy, rect.h * scaleY);

    setSnipImage(null);

    if (sw < 12 || sh < 12) return;

    // Add white quiet-zone padding around cropped QR for reliable decoding
    const pad = 24;
    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = Math.round(sw + pad * 2);
    cropCanvas.height = Math.round(sh + pad * 2);
    const ctx = cropCanvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cropCanvas.width, cropCanvas.height);
    ctx.drawImage(imgEl, sx, sy, sw, sh, pad, pad, sw, sh);

    cropCanvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "snip-qr.png", { type: "image/png" });
      await decodeQrFromFile(file);
    }, "image/png");
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await decodeQrFromFile(file);
  };

  const submitManual = (event) => {
    event.preventDefault();
    void verifyToken(token);
  };

  const selRect = getSelectionRect();

  return (
    <section className="space-y-4 rounded-[20px] border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
      {/* Hidden decoder mount for Screen Snip & Image Upload */}
      <div id="g6-qr-file-decoder" className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      <header className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b3d2e]/10 text-[#0b3d2e]">
          <QrCode className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-900">{text.title}</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{text.description}</p>
        </div>
      </header>

      <div className="overflow-hidden rounded-xl bg-gray-950">
        <div
          id="g6-qr-reader"
          className="min-h-28 w-full [&_video]:!w-full [&_video]:!max-h-[60vh] [&_video]:!object-cover [&_img]:hidden"
        />
        {cameraState !== "on" && (
          <div className="flex min-h-20 items-center justify-center gap-2 px-3 text-center text-xs text-gray-300">
            <Camera className="h-4 w-4 shrink-0" />
            <span>{cameraError || text.cameraHelp}</span>
          </div>
        )}
      </div>

      {/* Primary Action Row: Camera + Screen Snip (+) + Scan Image */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {cameraState === "on" ? (
          <button
            type="button"
            onClick={() => void stopCamera()}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-gray-300 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            <CameraOff className="h-4 w-4" />
            <span>{text.stop}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void startCamera()}
            disabled={cameraState === "starting" || !selectedTripId}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0b3d2e] px-3 text-xs font-semibold text-white hover:bg-[#082e23] disabled:opacity-60 cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            <span>{cameraState === "starting" ? text.starting : text.start}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void startScreenSnip()}
          disabled={!selectedTripId || submitting}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#0b3d2e]/30 bg-[#0b3d2e]/5 px-3 text-xs font-semibold text-[#0b3d2e] hover:bg-[#0b3d2e]/10 disabled:opacity-50 cursor-pointer"
        >
          <Crop className="h-4 w-4" />
          <span>{text.snipBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={!selectedTripId || submitting}
          className="sm:col-span-2 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50 cursor-pointer"
        >
          <ImageUp className="h-4 w-4" />
          <span>{text.uploadBtn}</span>
        </button>
      </div>

      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
            result.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {result.success ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="font-semibold">{result.message}</div>
            {result.booking && (
              <div className="mt-1 space-y-0.5 text-xs opacity-85">
                <div>
                  {text.passenger}: {result.booking.studentName || result.booking.passengerName || "—"}
                </div>
                <div>
                  {text.seat}: {result.booking.seatNumber || "—"}
                </div>
                {result.boardedAt && (
                  <div>
                    {text.boardedAt}:{" "}
                    {new Date(result.boardedAt).toLocaleTimeString(lang === "en" ? "en" : "bn-BD", {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <form onSubmit={submitManual} className="space-y-2 border-t border-gray-100 pt-4">
        <label htmlFor="g6-manual-token" className="block text-xs font-semibold text-gray-700">
          {text.manual}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="g6-manual-token"
            type="text"
            autoComplete="off"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder={text.placeholder}
            disabled={!selectedTripId || submitting}
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-900 focus:border-[#0b3d2e] focus:bg-white focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={submitting || !selectedTripId || !token.trim()}
            className="min-h-10 shrink-0 rounded-xl bg-gray-800 px-4 text-xs font-semibold text-white hover:bg-gray-700 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? text.busy : text.submit}
          </button>
        </div>
      </form>

      {/* Full-Screen Crosshair (+) Snip Overlay */}
      {snipImage && (
        <div
          onPointerDown={handleSnipPointerDown}
          onPointerMove={handleSnipPointerMove}
          onPointerUp={handleSnipPointerUp}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 select-none"
          style={{ cursor: "crosshair" }}
        >
          {/* Floating Instruction Bar */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 rounded-full bg-[#0b3d2e] text-white px-4 py-2 text-xs font-semibold shadow-xl"
            style={{ cursor: "default" }}
          >
            <Crop className="w-3.5 h-3.5 shrink-0" />
            <span>{text.snipHint}</span>
            <button
              type="button"
              onClick={() => {
                setSnipImage(null);
                setDragStart(null);
                setDragCurrent(null);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-0.5 text-[11px] cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>{text.snipCancel}</span>
            </button>
          </div>

          <img
            ref={snipImgRef}
            src={snipImage}
            alt="Screen capture"
            draggable={false}
            className="max-h-screen max-w-screen object-contain pointer-events-none"
          />

          {/* Live Selection Box */}
          {selRect && selRect.w > 4 && selRect.h > 4 && (
            <div
              className="fixed pointer-events-none border-2 border-emerald-400 bg-transparent"
              style={{
                left: selRect.x,
                top: selRect.y,
                width: selRect.w,
                height: selRect.h,
                boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.52)",
              }}
            />
          )}
        </div>
      )}
    </section>
  );
}
