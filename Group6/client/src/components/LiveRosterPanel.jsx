import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { apiRequest } from "../services/api";

// ─── Bengali / English label map ───────────────────────────────────────────
const LABELS = {
  bn: {
    title: "লাইভ বোর্ডিং রোস্টার",
    total: "মোট",
    boarded: "উঠেছে",
    notBoarded: "বাকি",
    noShow: "অনুপস্থিত",
    tabAll: "সব",
    tabBoarded: "উঠেছে",
    tabNotBoarded: "এখনো আসেনি",
    tabNoShow: "অনুপস্থিত",
    searchPlaceholder: "নাম, রোল বা সিট নম্বর দিয়ে খুঁজুন…",
    seat: "সিট",
    name: "নাম",
    roll: "রোল",
    status: "স্ট্যাটাস",
    boardingTime: "বোর্ডিং সময়",
    action: "অ্যাকশন",
    markNoShow: "No-Show মার্ক",
    marking: "মার্ক হচ্ছে…",
    statusBoarded: "বোর্ডেড",
    statusNotBoarded: "বাকি",
    statusNoShow: "অনুপস্থিত",
    noData: "কোনো যাত্রী পাওয়া যায়নি।",
    noTripSelected: "কোনো ট্রিপ নির্বাচন করা হয়নি।",
    errorLoad: "রোস্টার লোড করতে সমস্যা হয়েছে।",
    confirmNoShow: (name, seat) =>
      `সিট ${seat} (${name}) — এই যাত্রীকে No-Show হিসেবে চিহ্নিত করবেন?`,
    autoRefresh: "অটো-রিফ্রেশ ১৫ সে",
    refreshing: "আপডেট হচ্ছে…",
    dept: "বিভাগ",
  },
  en: {
    title: "Live Boarding Roster",
    total: "Total",
    boarded: "Boarded",
    notBoarded: "Not Boarded",
    noShow: "No-Show",
    tabAll: "All",
    tabBoarded: "Boarded",
    tabNotBoarded: "Not Yet",
    tabNoShow: "No-Show",
    searchPlaceholder: "Search by name, roll or seat…",
    seat: "Seat",
    name: "Name",
    roll: "Roll",
    status: "Status",
    boardingTime: "Boarded At",
    action: "Action",
    markNoShow: "Mark No-Show",
    marking: "Marking…",
    statusBoarded: "Boarded",
    statusNotBoarded: "Not Boarded",
    statusNoShow: "No-Show",
    noData: "No passengers found.",
    noTripSelected: "No trip selected.",
    errorLoad: "Failed to load roster.",
    confirmNoShow: (name, seat) =>
      `Seat ${seat} (${name}) — Mark this passenger as No-Show?`,
    autoRefresh: "Auto-refresh 15s",
    refreshing: "Refreshing…",
    dept: "Dept",
  },
};

// ─── Status badge styles ───────────────────────────────────────────────────
function StatusBadge({ status, lang }) {
  const L = LABELS[lang] || LABELS.bn;
  if (status === "BOARDED")
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
        <CheckCircle2 className="w-3 h-3" />
        {L.statusBoarded}
      </span>
    );
  if (status === "NO_SHOW")
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-600">
        <XCircle className="w-3 h-3" />
        {L.statusNoShow}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-700">
      <Clock className="w-3 h-3" />
      {L.statusNotBoarded}
    </span>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────
export default function LiveRosterPanel({
  selectedTripId,
  refreshTrigger,
  onRosterChange,
  lang = "bn",
}) {
  const L = LABELS[lang] || LABELS.bn;

  const [roster, setRoster] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    boarded: 0,
    notYetBoarded: 0,
    noShow: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [markingId, setMarkingId] = useState(null);

  // ─── Fetch roster from backend ─────────────────────────────────────────
  const fetchRoster = useCallback(async () => {
    if (!selectedTripId) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest(
        `/api/check-in/roster/${selectedTripId}`
      );
      if (res.ok && res.data?.success) {
        setRoster(res.data.roster || []);
        setStats(
          res.data.stats || {
            total: 0,
            boarded: 0,
            notYetBoarded: 0,
            noShow: 0,
          }
        );
      } else {
        setError(res.data?.messageBn || L.errorLoad);
      }
    } catch {
      setError(L.errorLoad);
    } finally {
      setLoading(false);
    }
  }, [selectedTripId, L.errorLoad]);

  // ─── Auto-refresh every 15 seconds ────────────────────────────────────
  const intervalRef = useRef(null);
  useEffect(() => {
    fetchRoster();
    intervalRef.current = setInterval(fetchRoster, 15000);
    return () => clearInterval(intervalRef.current);
  }, [fetchRoster]);

  // ─── Refresh when refreshTrigger changes ──────────────────────────────
  useEffect(() => {
    if (refreshTrigger > 0) fetchRoster();
  }, [refreshTrigger, fetchRoster]);

  // ─── Mark No-Show ──────────────────────────────────────────────────────
  const handleMarkNoShow = async (booking) => {
    const confirmed = window.confirm(
      L.confirmNoShow(booking.studentName, booking.seatNumber)
    );
    if (!confirmed) return;

    setMarkingId(booking.bookingId);
    try {
      const res = await apiRequest(
        `/api/check-in/roster/${booking.bookingId}/no-show`,
        { method: "PATCH" }
      );
      if (res.ok && res.data?.success) {
        await fetchRoster();
        if (onRosterChange) onRosterChange();
      } else {
        alert(res.data?.messageBn || "No-Show মার্ক করা যায়নি।");
      }
    } catch {
      alert("No-Show মার্ক করা যায়নি।");
    } finally {
      setMarkingId(null);
    }
  };

  // ─── Filter + Search ───────────────────────────────────────────────────
  const filtered = roster.filter((p) => {
    const matchTab =
      activeTab === "ALL" ||
      (activeTab === "BOARDED" && p.status === "BOARDED") ||
      (activeTab === "NOT_BOARDED" && p.status === "CONFIRMED") ||
      (activeTab === "NO_SHOW" && p.status === "NO_SHOW");

    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.studentName?.toLowerCase().includes(q) ||
      p.studentId?.toLowerCase().includes(q) ||
      p.seatNumber?.toLowerCase().includes(q) ||
      p.department?.toLowerCase().includes(q);

    return matchTab && matchSearch;
  });

  // ─── Tab definitions ───────────────────────────────────────────────────
  const tabs = [
    { key: "ALL", label: L.tabAll, count: stats.total },
    { key: "BOARDED", label: L.tabBoarded, count: stats.boarded },
    { key: "NOT_BOARDED", label: L.tabNotBoarded, count: stats.notYetBoarded },
    { key: "NO_SHOW", label: L.tabNoShow, count: stats.noShow },
  ];

  // ─── Stat cards ────────────────────────────────────────────────────────
  const statCards = [
    {
      label: L.total,
      value: stats.total,
      icon: <Users className="w-4 h-4" />,
      bg: "bg-blue-50",
      text: "text-blue-700",
      border: "border-blue-200",
    },
    {
      label: L.boarded,
      value: stats.boarded,
      icon: <CheckCircle2 className="w-4 h-4" />,
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200",
    },
    {
      label: L.notBoarded,
      value: stats.notYetBoarded,
      icon: <Clock className="w-4 h-4" />,
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
    },
    {
      label: L.noShow,
      value: stats.noShow,
      icon: <XCircle className="w-4 h-4" />,
      bg: "bg-red-50",
      text: "text-red-600",
      border: "border-red-200",
    },
  ];

  // ─── Render ────────────────────────────────────────────────────────────
  if (!selectedTripId) {
    return (
      <div className="rounded-[20px] bg-white border border-dashed border-gray-300 p-6 flex items-center justify-center min-h-[200px]">
        <p className="text-sm text-gray-400">{L.noTripSelected}</p>
      </div>
    );
  }

  return (
    <div className="rounded-[20px] bg-white border border-gray-200 shadow-xs overflow-hidden">
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#0b3d2e]/10 text-[#0b3d2e] flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900">{L.title}</h2>
            <p className="text-[10px] text-gray-400">FR-G6-07</p>
          </div>
        </div>
        <button
          onClick={fetchRoster}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-medium text-gray-600 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span className="hidden sm:inline">
            {loading ? L.refreshing : L.autoRefresh}
          </span>
        </button>
      </div>

      {/* ── 4 Stats Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 border-b border-gray-100">
        {statCards.map((c) => (
          <div
            key={c.label}
            className={`flex flex-col items-center justify-center rounded-xl border p-2.5 ${c.bg} ${c.border}`}
          >
            <span className={`${c.text} mb-1`}>{c.icon}</span>
            <span className={`text-xl font-bold ${c.text}`}>{c.value}</span>
            <span className={`text-[11px] font-medium ${c.text} opacity-80`}>
              {c.label}
            </span>
          </div>
        ))}
      </div>

      {/* ── Filter Tabs ── */}
      <div className="flex gap-1 px-3 pt-3 pb-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.key
                ? "bg-[#0b3d2e] text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {tab.label}
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                activeTab === tab.key
                  ? "bg-white/20 text-white"
                  : "bg-gray-200 text-gray-500"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* ── Search Box ── */}
      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={L.searchPlaceholder}
            className="w-full pl-8 pr-4 py-2 rounded-xl border border-gray-200 text-sm bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#0b3d2e]/30 focus:border-[#0b3d2e]/50"
          />
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mx-3 mb-3 flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-600">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── Passenger List ── */}
      <div className="overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-sm text-gray-400">
            {L.noData}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-y border-gray-100">
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.seat}
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.name}
                </th>
                <th className="hidden sm:table-cell px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.roll}
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.status}
                </th>
                <th className="hidden md:table-cell px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.boardingTime}
                </th>
                <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">
                  {L.action}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((p) => (
                <tr
                  key={p.bookingId}
                  className={`hover:bg-gray-50/70 transition ${
                    p.status === "NO_SHOW" ? "opacity-60" : ""
                  }`}
                >
                  {/* Seat */}
                  <td className="px-3 py-2.5">
                    <span className="inline-block min-w-[2rem] text-center bg-gray-100 rounded-lg px-2 py-0.5 text-xs font-bold text-gray-700">
                      {p.seatNumber}
                    </span>
                  </td>

                  {/* Name + dept (mobile) */}
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-gray-900 text-xs leading-tight">
                      {p.studentName}
                    </div>
                    <div className="sm:hidden text-[10px] text-gray-400 mt-0.5">
                      {p.studentId}
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      {p.department}
                    </div>
                  </td>

                  {/* Roll — hidden on mobile */}
                  <td className="hidden sm:table-cell px-3 py-2.5 text-xs text-gray-600">
                    {p.studentId}
                  </td>

                  {/* Status badge */}
                  <td className="px-3 py-2.5">
                    <StatusBadge status={p.status} lang={lang} />
                  </td>

                  {/* Boarding time — hidden on small */}
                  <td className="hidden md:table-cell px-3 py-2.5 text-xs text-gray-500">
                    {p.boardedAt
                      ? new Date(p.boardedAt).toLocaleTimeString(
                          lang === "bn" ? "bn-BD" : "en-US",
                          { hour: "2-digit", minute: "2-digit" }
                        )
                      : "—"}
                  </td>

                  {/* Action: No-Show button */}
                  <td className="px-3 py-2.5">
                    {p.status === "CONFIRMED" ? (
                      <button
                        onClick={() => handleMarkNoShow(p)}
                        disabled={markingId === p.bookingId}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition cursor-pointer disabled:opacity-50 disabled:cursor-wait"
                      >
                        <XCircle className="w-3 h-3" />
                        {markingId === p.bookingId ? L.marking : L.markNoShow}
                      </button>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Footer: result count ── */}
      {filtered.length > 0 && (
        <div className="px-4 py-2 border-t border-gray-100 text-[11px] text-gray-400 text-right">
          {filtered.length} / {stats.total}
          {lang === "bn" ? " জন দেখানো হচ্ছে" : " passengers shown"}
        </div>
      )}
    </div>
  );
}
