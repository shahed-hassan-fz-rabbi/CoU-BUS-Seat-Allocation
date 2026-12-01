import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      code: "UNAUTHORIZED",
      message: "Authentication required. Please log in.",
      messageBn: "অনুগ্রহ করে আগে লগইন করুন।",
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    let user = await User.findById(decoded.sub).select("-passwordHash").lean();
    if (!user && decoded.email) {
      user = await User.findOne({ email: decoded.email }).select("-passwordHash").lean();
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        code: "UNAUTHORIZED",
        message: "Session is no longer valid.",
        messageBn: "আপনার সেশনটি আর বৈধ নয়। অনুগ্রহ করে আবার লগইন করুন।",
      });
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      studentId: user.studentId,
      department: user.department,
      role: user.role,
      assignedTripIds: user.assignedTripIds || [],
    };
    next();
  } catch {
    return res.status(401).json({
      success: false,
      code: "UNAUTHORIZED",
      message: "Invalid or expired session token.",
      messageBn: "সেশন টোকেন অবৈধ বা মেয়াদ শেষ হয়েছে। আবার লগইন করুন।",
    });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: "FORBIDDEN",
        message: "You do not have permission to perform this action.",
        messageBn: "এই কাজটি করার অনুমতি আপনার অ্যাকাউন্টে নেই।",
      });
    }
    next();
  };
}

export function requireAssignedTrip(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      code: "UNAUTHORIZED",
      message: "Authentication required.",
      messageBn: "অনুগ্রহ করে আগে লগইন করুন।",
    });
  }

  if (req.user.role === "ADMIN") {
    return next();
  }

  const tripId = req.params.tripId || req.body?.tripId || req.query?.tripId;
  if (!tripId) {
    return next();
  }

  if (!req.user.assignedTripIds.includes(tripId)) {
    return res.status(403).json({
      success: false,
      code: "FORBIDDEN_TRIP",
      message: `You are not assigned to trip ${tripId}.`,
      messageBn: `আপনি ${tripId} ট্রিপটির দায়িত্বে নেই।`,
    });
  }

  next();
}
