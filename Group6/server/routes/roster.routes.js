import { Router } from "express";

// Owned by Member 4 (FR-G6-07: Live Boarding Roster & No-Show)
// Mounted at /api/check-in/roster
const router = Router();

router.get("/:tripId", (req, res) => {
  res.status(501).json({
    success: false,
    code: "NOT_IMPLEMENTED",
    message: "Live roster endpoint is owned by Member 4 (FR-G6-07).",
    messageBn: "লাইভ রোস্টার ফিচারটি Member 4 ইমপ্লিমেন্ট করবেন।",
  });
});

export default router;
