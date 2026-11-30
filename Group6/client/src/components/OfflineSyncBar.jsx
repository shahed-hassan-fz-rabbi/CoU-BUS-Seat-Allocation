import React from "react";
import { Wifi } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Owned by Member 5 (FR-G6-08: Offline Mode & Batch Sync)
export default function OfflineSyncBar() {
  const { t } = useAuth();
  return (
    <div className="rounded-2xl bg-white border border-dashed border-gray-300 px-4 py-3 flex items-center gap-3 text-xs text-gray-500">
      <Wifi className="w-4 h-4 text-[#0b3d2e] shrink-0" />
      <div>
        <span className="font-semibold text-gray-800">{t.member5SlotTitle}: </span>
        <span>{t.member5SlotDesc}</span>
      </div>
    </div>
  );
}
