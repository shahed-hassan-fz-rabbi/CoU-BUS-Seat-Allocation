import { Router } from "express";

// Owned by Member 5 (FR-G6-08: Offline-Tolerant Batch Sync)
// Mounted at /api/check-in/sync-batch
const router = Router();

router.post("/", (req, res) => {
  res.status(501).json({
    success: false,
    code: "NOT_IMPLEMENTED",
    message: "Offline batch sync endpoint is owned by Member 5 (FR-G6-08).",
    messageBn: "অফলাইন ব্যাচ সিঙ্ক ফিচারটি Member 5 ইমপ্লিমেন্ট করবেন।",
  });
});

export default router;
