import React, { useState, useEffect } from "react";
import { QrCode, ScanLine, RotateCcw, LogOut, Globe } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import BoardingPassView from "../components/BoardingPassView";
import QrScannerPanel from "../components/QrScannerPanel";
import ManualCheckInPanel from "../components/ManualCheckInPanel";
import LiveRosterPanel from "../components/LiveRosterPanel";
import OfflineSyncBar from "../components/OfflineSyncBar";
import { useOfflineQueue } from "../hooks/useOfflineQueue";

export default function PassAndCheckInPage() {
  const { user, lang, t, logout, toggleLang } = useAuth();

  const canAccessChecker = user?.role === "CHECKER" || user?.role === "ADMIN";
  const canAccessPass = user?.role === "RIDER" || user?.role === "ADMIN";

  const [activeTab, setActiveTab] = useState(
    user?.role === "CHECKER" ? "checker" : "rider"
  );
  const [trips, setTrips] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const offline = useOfflineQueue(selectedTripId);

  const loadData = async () => {
    try {
      const [tripsRes, bookingsRes] = await Promise.all([
        apiRequest("/api/boarding-pass/trips"),
        apiRequest("/api/boarding-pass/bookings"),
      ]);

      if (tripsRes.ok && tripsRes.data.success) {
        const list = tripsRes.data.trips || [];
        setTrips(list);
        if (list.length > 0 && !selectedTripId) {
          setSelectedTripId(list[0].tripId);
        }
      }

      if (bookingsRes.ok && bookingsRes.data.success) {
        const list = bookingsRes.data.bookings || [];
        setBookings(list);
        if (list.length > 0 && !selectedBookingId) {
          setSelectedBookingId(list[0].bookingId);
        }
      }
    } catch {
      // Offline fallback handled inside child views
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  const handleRefreshAll = () => {
    setRefreshTrigger((n) => n + 1);
    loadData();
  };

  const handleReset = async () => {
    if (!window.confirm(t.resetConfirm)) return;
    setIsResetting(true);
    try {
      await apiRequest("/api/check-in/reset", { method: "POST" });
      handleRefreshAll();
    } finally {
      setIsResetting(false);
    }
  };

  const roleLabel =
    user?.role === "ADMIN"
      ? t.roleAdmin
      : user?.role === "CHECKER"
      ? t.roleChecker
      : t.roleRider;

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#111827]">
      {/* Clean Minimal Top Bar */}
      <header className="no-print sticky top-0 z-20 bg-[#f5f5f7]/90 backdrop-blur-md border-b border-gray-200/80">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Brand with Fully Rounded CoU Emblem */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#0b3d2e] text-white flex items-center justify-center font-bold text-xs tracking-wide shadow-xs shrink-0">
              CoU
            </div>
            <div>
              <div className="text-sm font-bold text-gray-900 leading-tight">{t.brandTitle}</div>
              <div className="text-[11px] text-gray-500">
                {user?.name} · {roleLabel}
              </div>
            </div>
          </div>

          {/* Role-Aware Tab Switcher (only shown if user has both roles, i.e., Admin) */}
          {canAccessPass && canAccessChecker && (
            <div className="inline-flex rounded-full bg-gray-200/70 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("rider")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  activeTab === "rider"
                    ? "bg-white text-[#0b3d2e] shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{t.tabPass}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("checker")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  activeTab === "checker"
                    ? "bg-white text-[#0b3d2e] shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{t.tabChecker}</span>
              </button>
            </div>
          )}

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-gray-300 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-gray-500" />
              <span>{lang === "bn" ? "EN" : "বাংলা"}</span>
            </button>

            {canAccessChecker && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isResetting}
                title={t.resetDemo}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-gray-300 transition cursor-pointer"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin text-[#0b3d2e]" : ""}`} />
                <span className="hidden sm:inline">{t.resetDemo}</span>
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:text-red-600 hover:border-red-200 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8">
        {activeTab === "rider" && canAccessPass ? (
          <BoardingPassView
            bookings={bookings}
            selectedBookingId={selectedBookingId}
            setSelectedBookingId={setSelectedBookingId}
            refreshTrigger={refreshTrigger}
          />
        ) : (
          <div className="space-y-5">
            {/* Active Trip Selector */}
            <div className="rounded-2xl bg-white border border-gray-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
              <span className="text-xs font-semibold text-gray-500">{t.activeTripLabel}</span>
              {trips.length === 0 ? (
                <span className="text-xs text-red-600">{t.noAssignedTrips}</span>
              ) : (
                <select
                  value={selectedTripId}
                  onChange={(e) => setSelectedTripId(e.target.value)}
                  className="text-sm font-bold text-gray-900 bg-transparent focus:outline-none cursor-pointer"
                >
                  {trips.map((tr) => (
                    <option key={tr.tripId} value={tr.tripId}>
                      {lang === "bn" && tr.routeBn ? tr.routeBn : tr.route} ({tr.departureTime}) · {tr.busNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Member 5: Offline Mode & Sync Bar */}
            <OfflineSyncBar
              selectedTripId={selectedTripId}
              onSyncComplete={handleRefreshAll}
              lang={lang}
              offlineState={offline}
            />

            {/* Checker Desk 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-5">
                {/* Member 2: Camera QR Scanner */}
                <QrScannerPanel
                  selectedTripId={selectedTripId}
                  isOfflineMode={!offline.online}
                  onOfflineQueueAdd={(token) => offline.addToQueue(token, selectedTripId)}
                  onCheckInSuccess={handleRefreshAll}
                  lang={lang}
                />
                {/* Member 3: Manual Search & Check-in */}
                <ManualCheckInPanel
                  selectedTripId={selectedTripId}
                  onCheckInSuccess={handleRefreshAll}
                  lang={lang}
                />
              </div>

              <div className="lg:col-span-7">
                {/* Member 4: Live Boarding Roster */}
                <LiveRosterPanel
                  selectedTripId={selectedTripId}
                  refreshTrigger={refreshTrigger}
                  onRosterChange={handleRefreshAll}
                  lang={lang}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
