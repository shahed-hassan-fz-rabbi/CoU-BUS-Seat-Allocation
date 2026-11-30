import { Router } from "express";

// Owned by Member 3 (FR-G6-06: Manual Search & Check-in)
// Mounted at /api/check-in/manual
const router = Router();

router.get("/search", (req, res) => {
  res.status(501).json({
    success: false,
    code: "NOT_IMPLEMENTED",
    message: "Manual search endpoint is owned by Member 3 (FR-G6-06).",
    messageBn: "ম্যানুয়াল সার্চ ফিচারটি Member 3 ইমপ্লিমেন্ট করবেন।",
  });
});

router.post("/", (req, res) => {
  res.status(501).json({
    success: false,
    code: "NOT_IMPLEMENTED",
    message: "Manual check-in endpoint is owned by Member 3 (FR-G6-06).",
    messageBn: "ম্যানুয়াল চেক-ইন ফিচারটি Member 3 ইমপ্লিমেন্ট করবেন।",
  });
});

export default router;
