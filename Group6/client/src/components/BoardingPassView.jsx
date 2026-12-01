import React, { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Download, Printer, ShieldCheck, WifiOff } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

const PASS_CACHE_PREFIX = "cou_g6_pass_cache_";

function splitRoute(routeText = "") {
  const parts = routeText.split(/⇄|→|<->|->|-/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { origin: parts[0], destination: parts[1] };
  }
  return { origin: routeText || "ক্যাম্পাস", destination: "কান্দিরপাড়" };
}

export default function BoardingPassView({
  bookings,
  selectedBookingId,
  setSelectedBookingId,
  refreshTrigger = 0,
}) {
  const { lang, t } = useAuth();
  const [passData, setPassData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [copied, setCopied] = useState(false);
  const qrContainerRef = useRef(null);

  useEffect(() => {
    if (!selectedBookingId) return;

    let cancelled = false;
    setLoading(true);
    setFromCache(false);

    apiRequest(`/api/boarding-pass/${selectedBookingId}`)
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data.success) {
          setPassData(data.pass);
          try {
            localStorage.setItem(PASS_CACHE_PREFIX + selectedBookingId, JSON.stringify(data.pass));
          } catch {}
        }
      })
      .catch(() => {
        if (cancelled) return;
        // Offline pass viewing fallback (Section 2.4)
        try {
          const cached = localStorage.getItem(PASS_CACHE_PREFIX + selectedBookingId);
          if (cached) {
            setPassData(JSON.parse(cached));
            setFromCache(true);
          }
        } catch {}
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBookingId, refreshTrigger]);

  const handleCopyToken = () => {
    if (!passData?.qrToken) return;
    navigator.clipboard.writeText(passData.qrToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // FR-G6-01: Download high-resolution PNG boarding pass using Canvas
  const handleDownloadPng = () => {
    if (!passData || !qrContainerRef.current) return;
    const svgEl = qrContainerRef.current.querySelector("svg");
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const w = 720;
      const h = 980;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");

      // Background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);

      // Deep Forest Header Band
      ctx.fillStyle = "#0b3d2e";
      ctx.fillRect(0, 0, w, 250);

      // Rounded CoU Emblem
      ctx.beginPath();
      ctx.arc(64, 58, 24, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CoU", 64, 64);

      ctx.textAlign = "left";
      ctx.font = "600 20px sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText(passData.trip?.busNumber || "CoU Bus", 104, 65);

      const routeText = lang === "bn" && passData.trip?.routeBn ? passData.trip.routeBn : passData.trip?.route;
      const { origin, destination } = splitRoute(routeText);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(`${origin}  →  ${destination}`, 44, 175);

      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "500 18px sans-serif";
      ctx.fillText(`Ref: ${passData.bookingRef}   •   Status: ${passData.status}`, 44, 215);

      // Metadata row
      ctx.fillStyle = "#6b7280";
      ctx.font = "500 18px sans-serif";
      ctx.fillText("Date", 44, 305);
      ctx.fillText("Departure", 280, 305);
      ctx.fillText("Seat", 560, 305);

      ctx.fillStyle = "#111827";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(passData.trip?.tripDate || "-", 44, 340);
      ctx.fillText(passData.trip?.departureTime || "-", 280, 340);

      ctx.fillStyle = "#0b3d2e";
      ctx.font = "bold 46px sans-serif";
      ctx.fillText(passData.seatNumber, 560, 352);

      // Dashed divider
      ctx.strokeStyle = "#e5e7eb";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(44, 395);
      ctx.lineTo(w - 44, 395);
      ctx.stroke();
      ctx.setLineDash([]);

      // QR Code centered
      const qrSize = 310;
      const qrX = (w - qrSize) / 2;
      const qrY = 435;
      ctx.strokeStyle = "#e5e7eb";
      ctx.lineWidth = 2;
      ctx.strokeRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      // Rider Info
      ctx.textAlign = "center";
      ctx.fillStyle = "#111827";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(passData.studentName, w / 2, 825);

      ctx.fillStyle = "#6b7280";
      ctx.font = "500 20px sans-serif";
      ctx.fillText(`ID: ${passData.studentId}  •  ${passData.department}`, w / 2, 862);

      ctx.fillStyle = "#9ca3af";
      ctx.font = "500 16px sans-serif";
      ctx.fillText("Comilla University Bus Seat Allocation System", w / 2, 930);

      URL.revokeObjectURL(url);
      const link = document.createElement("a");
      link.download = `CoU-Boarding-Pass-${passData.bookingRef}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    };
    img.src = url;
  };

  if (!bookings || bookings.length === 0) {
    return (
      <div className="max-w-[440px] mx-auto rounded-[22px] bg-white border border-gray-200 p-8 text-center text-sm text-gray-500">
        {t.noBookings}
      </div>
    );
  }

  const routeDisplay =
    lang === "bn" && passData?.trip?.routeBn ? passData.trip.routeBn : passData?.trip?.route || "";
  const { origin, destination } = splitRoute(routeDisplay);

  const statusBadge = () => {
    if (passData?.status === "BOARDED") {
      return (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-400/20 text-emerald-100">
          {t.statusBoarded}
        </span>
      );
    }
    if (passData?.status === "NO_SHOW") {
      return (
        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-400/20 text-rose-100">
          {t.statusNoShow}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-200/20 text-emerald-100">
        {t.statusConfirmed}
      </span>
    );
  };

  return (
    <div className="max-w-[480px] mx-auto space-y-4">
      {/* Member Name Tabs (Switch QR Passes by Member) */}
      {bookings.length > 1 && (
        <div className="no-print">
          <div className="text-xs font-semibold text-gray-500 mb-2 px-1">{t.yourBookings}</div>
          <div
            role="tablist"
            className="flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-gray-200/75 p-1.5"
          >
            {bookings.map((b) => {
              const isSelected = b.bookingId === selectedBookingId;
              const nameParts = (b.studentName || b.bookingRef).trim().split(/\s+/);
              const shortName =
                /^md\.?$/i.test(nameParts[0]) && nameParts.length > 1
                  ? nameParts[nameParts.length - 1]
                  : nameParts[0];
              return (
                <button
                  key={b.bookingId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedBookingId(b.bookingId)}
                  className={`flex-1 min-w-[76px] rounded-xl px-2.5 py-2 text-center transition cursor-pointer ${
                    isSelected
                      ? "bg-[#0b3d2e] text-white shadow-xs"
                      : "bg-transparent text-gray-700 hover:bg-white/70"
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-xs font-bold truncate">
                    {b.status === "BOARDED" && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected ? "bg-emerald-300" : "bg-emerald-600"
                        }`}
                      />
                    )}
                    <span>{shortName}</span>
                  </div>
                  <div
                    className={`text-[10px] font-mono mt-0.5 tabular-nums ${
                      isSelected ? "text-white/80" : "text-gray-500"
                    }`}
                  >
                    {b.seatNumber}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {fromCache && (
        <div className="no-print flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-800">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t.offlineCacheNotice}</span>
        </div>
      )}

      {loading || !passData ? (
        <div className="h-[460px] rounded-[22px] bg-white border border-gray-200 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-[#0b3d2e] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        /* Variant 1: Physical Wallet Boarding Pass */
        <div className="print-pass-card rounded-[22px] bg-white overflow-hidden shadow-[0_12px_32px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] border border-gray-200/70">
          {/* Deep Forest Header Band */}
          <div className="bg-[#0b3d2e] text-white px-6 pt-5 pb-6">
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-white/15 inline-flex items-center justify-center text-[11px] font-bold tracking-wide">
                  CoU
                </span>
                <span className="text-xs text-white/85 font-medium">
                  {passData.trip?.busNumber || "CoU Bus"}
                </span>
              </div>
              {statusBadge()}
            </div>

            {/* Origin -> Destination Route Track */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] text-white/70">{t.originLabel}</div>
                <div className="text-xl font-bold tracking-tight mt-0.5">{origin}</div>
              </div>

              <div className="flex-1 flex items-center gap-1.5 opacity-60 px-2">
                <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                <span className="flex-1 border-t border-dashed border-white" />
                <span className="text-xs">→</span>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-white/70">{t.destinationLabel}</div>
                <div className="text-xl font-bold tracking-tight mt-0.5">{destination}</div>
              </div>
            </div>
          </div>

          {/* 3-Column Metadata Strip */}
          <div className="px-6 py-4 grid grid-cols-3 gap-3 border-b border-dashed border-gray-200">
            <div>
              <div className="text-[11px] text-gray-500">{t.dateLabel}</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5 tabular-nums">
                {passData.trip?.tripDate || "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-gray-500">{t.departureLabel}</div>
              <div className="text-xs sm:text-sm font-semibold text-gray-900 mt-0.5 tabular-nums">
                {passData.trip?.departureTime || "—"}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-gray-500">{t.seatLabel}</div>
              <div className="text-2xl font-extrabold text-[#0b3d2e] leading-tight tabular-nums">
                {passData.seatNumber}
              </div>
            </div>
          </div>

          {/* Centered QR Code & Rider Info */}
          <div className="px-6 pt-6 pb-5 flex flex-col items-center text-center">
            <div
              ref={qrContainerRef}
              className="p-3.5 rounded-2xl bg-white border border-gray-200 shadow-xs"
            >
              <QRCodeSVG value={passData.qrToken} size={172} level="M" includeMargin={false} />
            </div>

            <div className="mt-4 text-base font-bold text-gray-900">{passData.studentName}</div>
            <div className="text-xs text-gray-500 mt-0.5 tabular-nums">
              {t.idLabel}: {passData.studentId} · {passData.department}
            </div>
            <div className="text-[11px] font-mono text-gray-400 mt-1">
              {t.refLabel}: {passData.bookingRef}
            </div>

            {passData.boardedAt ? (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-medium text-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {t.verifiedAt}: {new Date(passData.boardedAt).toLocaleTimeString()}
                </span>
              </div>
            ) : (
              <p className="mt-3 text-xs text-gray-500">{t.scanHint}</p>
            )}

            {/* Dev / Test Copy Encrypted Token */}
            <button
              type="button"
              onClick={handleCopyToken}
              className="no-print mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-[#0b3d2e] transition cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? t.copiedToken : t.copyToken}</span>
            </button>
          </div>

          {/* Bottom Download / Print Action Bar */}
          <div className="no-print bg-[#f9fafb] border-t border-gray-100 px-5 py-3.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b3d2e] hover:bg-[#082e23] text-white py-2.5 px-4 text-xs font-semibold transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.downloadPass}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-gray-700 py-2.5 px-4 text-xs font-semibold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t.printPass}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
