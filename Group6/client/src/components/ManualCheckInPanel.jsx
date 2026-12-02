import React, { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle, Search, XCircle } from "lucide-react";
import { apiRequest } from "../services/api";

const copy = {
  bn: {
    title: "ম্যানুয়াল চেক-ইন",
    description: "নাম, স্টুডেন্ট আইডি বা বুকিং রেফারেন্স দিয়ে যাত্রী খুঁজুন।",
    searchLabel: "নাম, স্টুডেন্ট আইডি বা বুকিং রেফারেন্স দিয়ে খুঁজুন",
    placeholder: "নাম, স্টুডেন্ট আইডি বা বুকিং রেফারেন্স লিখুন",
    searching: "যাত্রী খোঁজা হচ্ছে...",
    noResults: "কোনো যাত্রী পাওয়া যায়নি।",
    enterSearch: "যাত্রী খুঁজতে উপরের ঘরে লিখুন।",
    seat: "সিট",
    statusConfirmed: "কনফার্মড",
    statusBoarded: "বোর্ডেড",
    statusNoShow: "অনুপস্থিত",
    checkIn: "চেক-ইন",
    checkingIn: "চেক-ইন হচ্ছে...",
    searchFailed: "সার্চ করা যায়নি। আবার চেষ্টা করুন।",
    checkInFailed: "চেক-ইন করা যায়নি। আবার চেষ্টা করুন।",
    networkError: "সার্ভারের সঙ্গে সংযোগ করা যায়নি।",
  },
  en: {
    title: "Manual Check-in",
    description: "Find a passenger by name, Student ID, or booking reference.",
    searchLabel: "Search by name, Student ID, or booking reference",
    placeholder: "Enter name, Student ID, or booking reference",
    searching: "Searching passengers...",
    noResults: "No passengers found.",
    enterSearch: "Enter a search term above to find a passenger.",
    seat: "Seat",
    statusConfirmed: "Confirmed",
    statusBoarded: "Boarded",
    statusNoShow: "No-show",
    checkIn: "Check in",
    checkingIn: "Checking in...",
    searchFailed: "Search failed. Please try again.",
    checkInFailed: "Check-in failed. Please try again.",
    networkError: "Could not connect to the server.",
  },
};

function getStatusLabel(status, text) {
  if (status === "BOARDED") return text.statusBoarded;
  if (status === "NO_SHOW") return text.statusNoShow;
  return text.statusConfirmed;
}

export default function ManualCheckInPanel({
  selectedTripId,
  onCheckInSuccess,
  lang,
}) {
  const text = copy[lang === "en" ? "en" : "bn"];
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [checkingBookingId, setCheckingBookingId] = useState("");
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const search = query.trim();
    let active = true;

    if (!selectedTripId || !search) {
      setMatches([]);
      setIsSearching(false);
      setNotice(null);
      return () => {
        active = false;
      };
    }

    setMatches([]);
    setNotice(null);
    setIsSearching(true);
    const timeoutId = setTimeout(async () => {
      const params = new URLSearchParams({ tripId: selectedTripId, q: search });
      try {
        const { ok, data } = await apiRequest(
          `/api/check-in/manual/search?${params.toString()}`
        );
        if (!active) return;

        if (!ok || !data.success) {
          setMatches([]);
          setNotice({
            success: false,
            message:
              lang === "en"
                ? data.message || text.searchFailed
                : data.messageBn || text.searchFailed,
          });
          return;
        }

        setNotice(null);
        setMatches(data.matches || []);
      } catch {
        if (active) {
          setMatches([]);
          setNotice({ success: false, message: text.networkError });
        }
      } finally {
        if (active) setIsSearching(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [lang, query, selectedTripId]);

  const handleCheckIn = async (bookingId) => {
    setCheckingBookingId(bookingId);
    setNotice(null);

    try {
      const { ok, data } = await apiRequest("/api/check-in/manual", {
        method: "POST",
        body: JSON.stringify({ bookingId, tripId: selectedTripId }),
      });

      if (!ok || !data.success) {
        if (data.matches) setMatches(data.matches);
        setNotice({
          success: false,
          message:
            lang === "en"
              ? data.message || text.checkInFailed
              : data.messageBn || text.checkInFailed,
        });
        return;
      }

      setMatches((current) =>
        current.map((booking) =>
          booking.bookingId === bookingId ? data.booking : booking
        )
      );
      setNotice({
        success: true,
        message:
          lang === "en"
            ? data.message
            : data.messageBn || data.message,
      });
      onCheckInSuccess?.();
    } catch {
      setNotice({ success: false, message: text.networkError });
    } finally {
      setCheckingBookingId("");
    }
  };

  return (
    <section className="rounded-[20px] bg-white border border-gray-200 p-4 sm:p-5 space-y-4 shadow-xs">
      <div>
        <h3 className="text-sm font-bold text-gray-900">{text.title}</h3>
        <p className="text-xs text-gray-500 mt-1">{text.description}</p>
      </div>

      <label className="relative block">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          aria-label={text.searchLabel}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMatches([]);
            setNotice(null);
          }}
          placeholder={text.placeholder}
          disabled={!selectedTripId}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0b3d2e] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
      </label>

      {notice && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
            notice.success
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {notice.success ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      {isSearching ? (
        <div className="flex items-center gap-2 py-2 text-xs text-gray-500">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          {text.searching}
        </div>
      ) : query.trim() &&
        matches.length === 0 &&
        (!notice || notice.success) ? (
        <p className="py-2 text-xs text-gray-500">{text.noResults}</p>
      ) : !query.trim() ? (
        <p className="py-2 text-xs text-gray-400">{text.enterSearch}</p>
      ) : (
        <ul className="space-y-2" aria-live="polite">
          {matches.map((booking) => (
            <li
              key={booking.bookingId}
              className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-gray-900">
                    {booking.studentName}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600 border border-gray-200">
                    {getStatusLabel(booking.status, text)}
                  </span>
                </div>
                <p className="mt-1 break-words text-xs text-gray-600">
                  {text.seat} {booking.seatNumber} · {booking.studentId} ·{" "}
                  {booking.department} · {booking.bookingRef}
                </p>
              </div>
              {booking.status === "CONFIRMED" && (
                <button
                  type="button"
                  onClick={() => handleCheckIn(booking.bookingId)}
                  disabled={Boolean(checkingBookingId)}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#0b3d2e] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#14543f] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {checkingBookingId === booking.bookingId
                    ? text.checkingIn
                    : text.checkIn}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
