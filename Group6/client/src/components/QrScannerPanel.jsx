import React, { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { CheckCircle2, Camera, CameraOff, QrCode, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";
import { playScannerTone } from "../utils/scannerAudio";

const COPY = {
  bn: {
    title: "লাইভ QR স্ক্যানার", description: "যাত্রীর টিকিটের QR কোডটি ক্যামেরার সামনে ধরুন।",
    start: "ক্যামেরা চালু করুন", stop: "ক্যামেরা বন্ধ করুন", starting: "ক্যামেরা চালু হচ্ছে...",
    scanning: "QR কোড খোঁজা হচ্ছে...", unavailable: "ক্যামেরা চালু করা যায়নি। অনুমতি দিন অথবা টোকেন লিখুন।",
    manual: "ম্যানুয়াল টোকেন পেস্ট", placeholder: "QR টোকেন এখানে পেস্ট করুন", submit: "যাচাই করুন",
    busy: "যাচাই হচ্ছে...", queued: "অফলাইন কিউতে যোগ করা হয়েছে।", network: "সার্ভারের সাথে সংযোগ করা যায়নি।",
    passenger: "যাত্রী", seat: "সিট", boardedAt: "বোর্ডিং সময়", cameraHelp: "ক্যামেরা ব্যবহারে অনুমতি দিন।",
    codes: { INVALID_QR: "QR কোডটি সঠিক নয়।", EXPIRED_QR: "এই QR কোডের মেয়াদ শেষ।", ALREADY_BOARDED: "যাত্রী ইতিমধ্যে বাসে উঠেছেন।", TRIP_MISMATCH: "এই টিকিটটি নির্বাচিত যাত্রার নয়।", DATE_MISMATCH: "টিকিটের তারিখ মিলছে না।" },
  },
  en: {
    title: "Live QR scanner", description: "Hold the passenger’s ticket QR code in front of the camera.",
    start: "Start camera", stop: "Stop camera", starting: "Starting camera...",
    scanning: "Looking for a QR code...", unavailable: "Could not start the camera. Allow access or enter a token below.",
    manual: "Manual Token Paste", placeholder: "Paste QR token here", submit: "Verify",
    busy: "Verifying...", queued: "Added to the offline queue.", network: "Could not connect to the server.",
    passenger: "Passenger", seat: "Seat", boardedAt: "Boarded at", cameraHelp: "Allow camera access to scan.",
    codes: { INVALID_QR: "This QR code is invalid.", EXPIRED_QR: "This QR code has expired.", ALREADY_BOARDED: "This passenger has already boarded.", TRIP_MISMATCH: "This ticket is for a different trip.", DATE_MISMATCH: "The ticket date does not match." },
  },
};

export default function QrScannerPanel({ selectedTripId, isOfflineMode = false, onOfflineQueueAdd, onCheckInSuccess, lang = "bn" }) {
  const text = COPY[lang === "en" ? "en" : "bn"];
  const scannerRef = useRef(null);
  const lockedRef = useRef(false);
  const lockTimerRef = useRef(null);
  const processingRef = useRef(false);
  const [token, setToken] = useState("");
  const [result, setResult] = useState(null);
  const [cameraState, setCameraState] = useState("off");
  const [cameraError, setCameraError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try { if (scanner.isScanning) await scanner.stop(); } catch { /* Camera may already have stopped. */ }
      try { await scanner.clear(); } catch { /* The scanner container may already be gone. */ }
    }
    setCameraState("off");
  }, []);

  useEffect(() => () => {
    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    const scanner = scannerRef.current;
    if (scanner) {
      scanner.stop().catch(() => {}).finally(() => scanner.clear().catch(() => {}));
      scannerRef.current = null;
    }
  }, []);

  const verifyToken = useCallback(async (rawToken) => {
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
          method: "POST", body: JSON.stringify({ qrToken: value, tripId: selectedTripId }),
        });
        const success = Boolean(ok && data.success);
        const codeMessage = text.codes[data.code || data.errorCode];
        const message = lang === "en"
          ? data.message || codeMessage || (success ? "Check-in successful." : "QR verification failed.")
          : data.messageBn || codeMessage || data.message || (success ? "চেক-ইন সফল হয়েছে।" : "QR যাচাই করা যায়নি।");
        setResult({ success, message, booking: data.booking, boardedAt: data.boardedAt || data.booking?.boardedAt });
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
  }, [isOfflineMode, lang, onCheckInSuccess, onOfflineQueueAdd, selectedTripId, text]);

  const handleScan = useCallback((decodedText) => {
    if (lockedRef.current || processingRef.current) return;
    lockedRef.current = true;
    setToken(decodedText);
    setResult(null);
    void verifyToken(decodedText);
    lockTimerRef.current = setTimeout(() => { lockedRef.current = false; }, 2500);
  }, [verifyToken]);

  const startCamera = async () => {
    if (scannerRef.current || cameraState === "starting") return;
    setCameraError(""); setCameraState("starting");
    const scanner = new Html5Qrcode("g6-qr-reader", { verbose: false });
    scannerRef.current = scanner;
    try {
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: (width, height) => ({ width: Math.min(260, Math.floor(width * 0.82)), height: Math.min(260, Math.floor(height * 0.82)) }), aspectRatio: 1 }, handleScan, () => {});
      setCameraState("on");
    } catch {
      scannerRef.current = null;
      try { await scanner.clear(); } catch { /* No video surface was created. */ }
      setCameraState("off"); setCameraError(text.unavailable);
    }
  };

  const submitManual = (event) => { event.preventDefault(); void verifyToken(token); };

  return (
    <section className="space-y-4 rounded-[20px] border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
      <header className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b3d2e]/10 text-[#0b3d2e]"><QrCode className="h-4 w-4" /></div>
        <div><h3 className="text-sm font-bold text-gray-900">{text.title}</h3><p className="mt-0.5 text-xs leading-relaxed text-gray-500">{text.description}</p></div>
      </header>

      <div className="overflow-hidden rounded-xl bg-gray-950">
        <div id="g6-qr-reader" className="min-h-32 w-full [&_video]:!w-full [&_video]:!max-h-[60vh] [&_video]:!object-cover [&_img]:hidden" />
        {cameraState !== "on" && <div className="flex min-h-20 items-center justify-center gap-2 px-3 text-center text-xs text-gray-300"><Camera className="h-4 w-4" />{cameraError || text.cameraHelp}</div>}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        {cameraState === "on" ? <button type="button" onClick={() => void stopCamera()} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"><CameraOff className="h-4 w-4" />{text.stop}</button> : <button type="button" onClick={() => void startCamera()} disabled={cameraState === "starting" || !selectedTripId} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0b3d2e] px-4 text-sm font-semibold text-white hover:bg-[#082e23] disabled:opacity-60"><Camera className="h-4 w-4" />{cameraState === "starting" ? text.starting : text.start}</button>}
      </div>

      {result && <div role="status" aria-live="polite" className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${result.success ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}>
        {result.success ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
        <div className="min-w-0"><div className="font-semibold">{result.message}</div>{result.booking && <div className="mt-1 space-y-0.5 text-xs opacity-85"><div>{text.passenger}: {result.booking.studentName || result.booking.passengerName || "—"}</div><div>{text.seat}: {result.booking.seatNumber || "—"}</div>{result.boardedAt && <div>{text.boardedAt}: {new Date(result.boardedAt).toLocaleTimeString(lang === "en" ? "en" : "bn-BD", { hour: "numeric", minute: "2-digit" })}</div>}</div>}</div>
      </div>}

      <form onSubmit={submitManual} className="space-y-2 border-t border-gray-100 pt-4">
        <label htmlFor="g6-manual-token" className="block text-xs font-semibold text-gray-700">{text.manual}</label>
        <div className="flex flex-col gap-2 sm:flex-row"><input id="g6-manual-token" type="text" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder={text.placeholder} disabled={!selectedTripId || submitting} className="min-h-11 min-w-0 flex-1 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-900 focus:border-[#0b3d2e] focus:bg-white focus:outline-none disabled:opacity-50" /><button type="submit" disabled={submitting || !selectedTripId || !token.trim()} className="min-h-11 shrink-0 rounded-xl bg-gray-800 px-4 text-xs font-semibold text-white hover:bg-gray-700 disabled:opacity-50">{submitting ? text.busy : text.submit}</button></div>
      </form>
    </section>
  );
}
