import React, { useState } from "react";
import { CheckCircle2, XCircle, QrCode } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

// Owned by Member 2 (FR-G6-03: Live Camera QR Scanner)
// Member 1 includes a clean token-paste tester so POST /api/check-in/verify works out of the box.
export default function QrScannerPanel({
  selectedTripId,
  isOfflineMode = false,
  onOfflineQueueAdd,
  onCheckInSuccess,
}) {
  const { lang, t } = useAuth();
  const [tokenInput, setTokenInput] = useState("");
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed || !selectedTripId) return;

    if (isOfflineMode && onOfflineQueueAdd) {
      onOfflineQueueAdd(trimmed);
      setTokenInput("");
      return;
    }

    setSubmitting(true);
    setResult(null);
    try {
      const { ok, data } = await apiRequest("/api/check-in/verify", {
        method: "POST",
        body: JSON.stringify({ qrToken: trimmed, tripId: selectedTripId }),
      });
      setResult({
        success: ok && data.success,
        message: lang === "bn" ? data.messageBn || data.message : data.message,
        booking: data.booking,
      });
      if (ok && data.success && onCheckInSuccess) {
        setTokenInput("");
        onCheckInSuccess();
      }
    } catch {
      setResult({
        success: false,
        message: lang === "bn" ? "সার্ভারের সাথে সংযোগ করা যাচ্ছে না।" : "Server unreachable.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-[20px] bg-white border border-gray-200 p-5 space-y-4 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-[#0b3d2e]/10 text-[#0b3d2e] flex items-center justify-center shrink-0">
          <QrCode className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-900">{t.verifyTokenTitle}</h3>
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{t.verifyTokenSub}</p>
        </div>
      </div>

      {result && (
        <div
          className={`rounded-xl border px-3.5 py-3 text-xs flex items-start gap-2.5 ${
            result.success
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {result.success ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-semibold">{result.message}</div>
            {result.booking && (
              <div className="text-[11px] opacity-80 mt-0.5 tabular-nums">
                {result.booking.seatNumber} · {result.booking.studentName} ({result.booking.studentId})
              </div>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleVerify} className="flex gap-2">
        <input
          type="text"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder={t.pasteTokenPlaceholder}
          className="flex-1 rounded-xl border border-gray-300 bg-[#f9fafb] px-3 py-2 text-xs font-mono text-gray-900 focus:outline-none focus:bg-white focus:border-[#0b3d2e]"
        />
        <button
          type="submit"
          disabled={submitting || !selectedTripId}
          className="rounded-xl bg-[#0b3d2e] hover:bg-[#082e23] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer shrink-0"
        >
          {t.verifyBtn}
        </button>
      </form>
    </div>
  );
}
