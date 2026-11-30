import React from "react";
import { Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Owned by Member 4 (FR-G6-07: Live Boarding Roster & No-Show)
export default function LiveRosterPanel() {
  const { t } = useAuth();
  return (
    <div className="rounded-[20px] bg-white border border-dashed border-gray-300 p-5 flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center shrink-0">
        <Users className="w-4 h-4" />
      </div>
      <div>
        <h3 className="text-sm font-bold text-gray-800">{t.member4SlotTitle}</h3>
        <p className="text-xs text-gray-500 mt-0.5">{t.member4SlotDesc}</p>
      </div>
    </div>
  );
}
