import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { useOfflineQueue } from "../hooks/useOfflineQueue";

export default function OfflineSyncBar({ selectedTripId, onSyncComplete, lang = "bn", offlineState }) {
  const internalOffline = useOfflineQueue(selectedTripId);
  const {
    online,
    simulateOffline,
    setSimulateOffline,
    pendingCount,
    syncing,
    lastReport,
    addToQueue,
    sync,
  } = offlineState || internalOffline;
  const isBn = lang === "bn";
  const [qrToken, setQrToken] = useState("");
  const [queueMessage, setQueueMessage] = useState("");
  const reportedSync = useRef(null);
  const onSyncCompleteRef = useRef(onSyncComplete);
  const statusLabel = (status) => isBn ? ({
    SYNCED: "সিঙ্ক সফল",
    ALREADY_BOARDED: "আগেই বোর্ড করা",
    EXPIRED_QR: "মেয়াদোত্তীর্ণ QR",
    INVALID_QR: "অবৈধ QR",
    TRIP_MISMATCH: "ট্রিপ মেলেনি",
    DATE_MISMATCH: "তারিখ মেলেনি",
    BOOKING_NOT_FOUND: "বুকিং পাওয়া যায়নি",
    RECORD_SYNC_FAILED: "রেকর্ড সিঙ্ক ব্যর্থ",
  }[status] || "বাতিল") : status;

  useEffect(() => {
    onSyncCompleteRef.current = onSyncComplete;
  }, [onSyncComplete]);

  useEffect(() => {
    if (lastReport && reportedSync.current !== lastReport) {
      reportedSync.current = lastReport;
      if (lastReport.synced > 0) onSyncCompleteRef.current?.();
    }
  }, [lastReport]);

  return (
    <section className="rounded-2xl bg-white border border-gray-200 px-4 py-3 space-y-3 shadow-xs" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${online ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {online ? (isBn ? "অনলাইন" : "Online") : (isBn ? "অফলাইন" : "Offline")}
          </span>
          <span className="text-xs text-gray-600">
            {isBn ? "অপেক্ষমাণ" : "Pending"}: <strong className="text-gray-900">{pendingCount}</strong>
          </span>
          <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={simulateOffline}
              onChange={(event) => setSimulateOffline(event.target.checked)}
              className="accent-[#0b3d2e]"
            />
            {isBn ? "অফলাইন সিমুলেট" : "Simulate offline"}
          </label>
        </div>
        <button
          type="button"
          onClick={sync}
          disabled={!online || !pendingCount || syncing}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b3d2e] px-3 py-2 text-xs font-semibold text-white hover:bg-[#082e23] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? (isBn ? "সিঙ্ক হচ্ছে…" : "Syncing…") : (isBn ? "এখনই সিঙ্ক করুন" : "Sync now")}
        </button>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const added = addToQueue(qrToken.trim());
          setQueueMessage(added
            ? (isBn ? "চেক-ইন অফলাইন কিউতে রাখা হয়েছে।" : "Check-in added to the offline queue.")
            : (isBn ? "QR টোকেনটি আগে থেকেই কিউতে আছে বা সংরক্ষণ করা যায়নি।" : "Token is already queued or could not be stored."));
          if (added) setQrToken("");
        }}
      >
        <input
          value={qrToken}
          onChange={(event) => setQrToken(event.target.value)}
          aria-label={isBn ? "QR টোকেন" : "QR token"}
          placeholder={isBn ? "অফলাইনে স্ক্যান করা QR টোকেন" : "QR token scanned offline"}
          className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-xs font-mono focus:border-[#0b3d2e] focus:bg-white focus:outline-none"
        />
        <button type="submit" disabled={!selectedTripId || !qrToken.trim()} className="rounded-xl border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          {isBn ? "কিউতে রাখুন" : "Queue check-in"}
        </button>
      </form>
      {queueMessage && <p className="text-[11px] text-gray-500">{queueMessage}</p>}

      {lastReport && (
        <div className="border-t border-gray-100 pt-2.5 text-xs text-gray-700">
          <div className="flex items-center gap-1.5 font-semibold text-gray-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {isBn ? "শেষ সিঙ্কের রিপোর্ট" : "Last sync report"}
            <span className="font-normal text-emerald-800">{isBn ? `সফল ${lastReport.synced}` : `Synced ${lastReport.synced}`}</span>
            <span className="font-normal text-amber-800">{isBn ? `ডুপ্লিকেট ${lastReport.duplicates}` : `Duplicates ${lastReport.duplicates}`}</span>
            <span className="font-normal text-red-700">{isBn ? `বাতিল ${lastReport.failed}` : `Rejected ${lastReport.failed}`}</span>
          </div>
          {!!lastReport.details?.length && (
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {lastReport.details.map((item) => (
                <li key={item.clientQueueId || `${item.status}-${item.bookingId}`} className="truncate text-[11px] text-gray-500">
                  {item.clientQueueId || item.bookingId || "—"}: {statusLabel(item.status)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
