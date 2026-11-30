import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";

const STORAGE_KEY = "cou_g6_offline_queue";

function readQueue() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeQueue(queue) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    return true;
  } catch {
    return false;
  }
}

export function useOfflineQueue(tripId) {
  const [queue, setQueue] = useState(readQueue);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [simulateOffline, setSimulateOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastReport, setLastReport] = useState(null);

  const online = browserOnline && !simulateOffline;
  const tripQueue = useMemo(() => queue.filter((item) => item.tripId === tripId), [queue, tripId]);

  useEffect(() => {
    const goOnline = () => setBrowserOnline(true);
    const goOffline = () => setBrowserOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const addToQueue = useCallback((qrToken, scanTripId = tripId) => {
    if (!qrToken || !scanTripId) return false;
    const current = readQueue();
    if (current.some((item) => item.qrToken === qrToken && item.tripId === scanTripId)) {
      setQueue(current);
      return false;
    }
    const next = [
      ...current,
      {
        clientQueueId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        tripId: scanTripId,
        qrToken,
        scannedAt: new Date().toISOString(),
      },
    ];
    if (!writeQueue(next)) return false;
    setQueue(next);
    return true;
  }, [tripId]);

  const sync = useCallback(async () => {
    if (!tripId || !tripQueue.length || !online || syncing) return null;
    setSyncing(true);
    try {
      const { ok, data } = await apiRequest("/api/check-in/sync-batch", {
        method: "POST",
        body: JSON.stringify({
          tripId,
          items: tripQueue.map(({ clientQueueId, qrToken, scannedAt }) => ({ clientQueueId, qrToken, scannedAt })),
        }),
      });
      if (!Array.isArray(data?.details)) return null;

      const completedIds = new Set(
        data.details
          .filter((detail) => detail.status === "SYNCED" || detail.status === "ALREADY_BOARDED")
          .map((detail) => detail.clientQueueId)
      );
      const current = readQueue();
      if (ok && data.success) {
        const next = current.filter((item) => !completedIds.has(item.clientQueueId));
        if (!writeQueue(next)) return null;
        setQueue(next);
      }
      setLastReport({
        synced: data.summary?.synced ?? data.details.filter((item) => item.status === "SYNCED").length,
        duplicates: data.summary?.duplicates ?? data.details.filter((item) => item.status === "ALREADY_BOARDED").length,
        failed: data.summary?.failed ?? data.details.filter((item) => !["SYNCED", "ALREADY_BOARDED"].includes(item.status)).length,
        details: data.details,
      });
      return data;
    } catch {
      // A network error leaves persisted queue contents untouched.
      return null;
    } finally {
      setSyncing(false);
    }
  }, [online, syncing, tripId, tripQueue]);

  useEffect(() => {
    if (online && tripQueue.length) sync();
  }, [online, tripId]); // Sync once connectivity returns or a trip is selected.

  return {
    queue: tripQueue,
    pendingCount: tripQueue.length,
    online,
    simulateOffline,
    setSimulateOffline,
    syncing,
    lastReport,
    addToQueue,
    sync,
  };
}
