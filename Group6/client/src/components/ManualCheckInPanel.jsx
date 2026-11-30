import React from "react";
import { Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Owned by Member 3 (FR-G6-06: Manual Search & Check-in)
export default function ManualCheckInPanel() {
  const { t } = useAuth();
  return (
    <div className="rounded-[20px] bg-white border border-dashed border-gray-300 p-5 flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
        <Search className="w-4 h-4" />
      </div>
      <div>
        <h3 className="text-sm font-bold text-gray-800">{t.member3SlotTitle}</h3>
        <p className="text-xs text-gray-500 mt-0.5">{t.member3SlotDesc}</p>
      </div>
    </div>
  );
}
