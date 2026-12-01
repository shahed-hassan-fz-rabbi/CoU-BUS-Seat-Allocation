import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const email = (req.body?.email || "").trim().toLowerCase();
    const password = req.body?.password || "";

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        code: "MISSING_CREDENTIALS",
        message: "Email and password are required.",
        messageBn: "ইমেইল এবং পাসওয়ার্ড উভয়ই দিতে হবে।",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
        messageBn: "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
      });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
        messageBn: "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
      });
    }

    const token = jwt.sign(
      { sub: user._id.toString(), email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        studentId: user.studentId,
        department: user.department,
        role: user.role,
        assignedTripIds: user.assignedTripIds || [],
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      code: "SERVER_ERROR",
      message: "Could not complete login.",
      messageBn: "লগইন করা যায়নি। একটু পরে আবার চেষ্টা করুন।",
    });
  }
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  res.json({ success: true, user: req.user });
});

export default router;
