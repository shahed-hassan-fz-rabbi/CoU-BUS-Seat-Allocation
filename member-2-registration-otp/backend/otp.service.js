import crypto from 'node:crypto';
import { hashPassword, sanitizeUser } from '../../server/src/utils/crypto.js';
import { AppError } from '../../server/src/utils/httpError.js';
import {
  isValidEmail,
  validateAccountFields,
} from '../../server/src/utils/validators.js';
import { createTrackerOtpAdapter } from './trackerOtp.adapter.js';

function hashOtp(email, otp, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

export function createOtpService(
  store,
  {
    adapter = createTrackerOtpAdapter(),
    nowFn = () => Date.now(),
    secret = process.env.OTP_SECRET || 'cou-bus-otp-hmac-secret-change-me',
    expirySeconds = Number(process.env.OTP_EXPIRY_SECONDS || 300),
    resendCooldownSeconds = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 60),
    maxRequestsPerWindow = Number(process.env.OTP_MAX_REQUESTS_PER_WINDOW || 3),
    rateWindowSeconds = Number(process.env.OTP_RATE_WINDOW_SECONDS || 900),
    maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS || 5),
  } = {}
) {
  return {
    async registerUser(payload = {}) {
      const normalized = {
        fullName: String(payload.fullName || '').trim(),
        studentId: String(payload.studentId || '').trim(),
        department: String(payload.department || 'General').trim(),
        username: String(payload.username || '').trim().toLowerCase(),
        email: String(payload.email || '').trim().toLowerCase(),
        phone: String(payload.phone || '').trim(),
        emergencyContact: String(payload.emergencyContact || '').trim(),
        defaultBoardingPoint: String(payload.defaultBoardingPoint || 'Campus Gate').trim(),
        preferredSeatType: String(payload.preferredSeatType || 'Any').trim(),
        password: String(payload.password || ''),
      };

      const errors = validateAccountFields(normalized, {
        requireCouStudentEmail: true,
        validateBoarding: true,
      });
      if (errors.length > 0) {
        throw new AppError(errors[0], 400, 'VALIDATION_ERROR', null, errors);
      }

      const conflict = await store.findConflictUser(normalized);
      if (conflict) {
        throw new AppError(
          'An account with this email, username, or student ID already exists.',
          409,
          'DUPLICATE_ACCOUNT'
        );
      }

      const user = await store.createUser({
        couTrackerId: `TRK-${normalized.studentId}`,
        studentId: normalized.studentId,
        username: normalized.username,
        email: normalized.email,
        passwordHash: hashPassword(normalized.password),
        role: 'Rider',
        isVerified: false,
        isSuspended: false,
        hasSeenWelcomeNotice: false,
        tokenVersion: 1,
        profile: {
          fullName: normalized.fullName,
          department: normalized.department,
          phone: normalized.phone,
          defaultBoardingPoint: normalized.defaultBoardingPoint,
          preferredSeatType: normalized.preferredSeatType,
          emergencyContact: normalized.emergencyContact,
        },
      });

      const otpMeta = await this.sendOtp(normalized.email);
      return { user: sanitizeUser(user), otp: otpMeta };
    },

    async sendOtp(rawEmail) {
      const email = String(rawEmail || '').trim().toLowerCase();
      if (!isValidEmail(email)) {
        throw new AppError(
          'Please provide a valid university email address.',
          400,
          'INVALID_EMAIL'
        );
      }

      const account = await store.findUserByIdentifier(email);
      if (!account || account.email.toLowerCase() !== email) {
        throw new AppError(
          'No CoU Bus Tracker account found for this email.',
          404,
          'ACCOUNT_NOT_FOUND'
        );
      }

      if (account.isSuspended) {
        throw new AppError(
          'Suspended accounts cannot request OTP verification.',
          403,
          'ACCOUNT_SUSPENDED'
        );
      }

      const now = nowFn();
      const existing = await store.findOtpRecord(email);
      const rate = existing || { requestTimestamps: [], lastSentAt: 0 };

      const elapsed = (now - (rate.lastSentAt || 0)) / 1000;
      if (rate.lastSentAt > 0 && elapsed < resendCooldownSeconds) {
        const retryAfterSeconds = Math.ceil(resendCooldownSeconds - elapsed);
        throw new AppError(
          `Please wait ${retryAfterSeconds} seconds before requesting another OTP.`,
          429,
          'OTP_COOLDOWN_ACTIVE',
          { retryAfterSeconds }
        );
      }

      const cutoff = now - rateWindowSeconds * 1000;
      const recentTimestamps = (rate.requestTimestamps || []).filter((ts) => ts > cutoff);
      if (recentTimestamps.length >= maxRequestsPerWindow) {
        throw new AppError(
          'Too many OTP requests. Please try again later.',
          429,
          'OTP_RATE_LIMITED',
          { retryAfterSeconds: rateWindowSeconds }
        );
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const dispatch = await adapter.dispatchEmailOtp({
        email,
        otp,
        expiresInSeconds: expirySeconds,
      });

      recentTimestamps.push(now);
      await store.upsertOtpRecord(email, {
        email,
        otpHash: hashOtp(email, otp, secret),
        expiresAt: new Date(now + expirySeconds * 1000),
        attempts: 0,
        consumed: false,
        requestTimestamps: recentTimestamps,
        lastSentAt: now,
      });

      return {
        email,
        expiresInSeconds: expirySeconds,
        resendCooldownSeconds,
        deliveryProvider: dispatch.provider,
      };
    },

    async verifyOtp({ email: rawEmail, otp: rawOtp }) {
      const email = String(rawEmail || '').trim().toLowerCase();
      const otp = String(rawOtp || '').trim();

      if (!isValidEmail(email)) {
        throw new AppError('Valid email address is required.', 400, 'INVALID_EMAIL');
      }
      if (!/^\d{6}$/.test(otp)) {
        throw new AppError('OTP must be a 6-digit numeric code.', 400, 'INVALID_OTP_FORMAT');
      }

      const record = await store.findOtpRecord(email);
      if (!record || record.consumed || !record.otpHash || !record.expiresAt) {
        throw new AppError(
          'No active OTP request found. Please request a new OTP.',
          400,
          'OTP_NOT_FOUND'
        );
      }

      if (nowFn() > new Date(record.expiresAt).getTime()) {
        await store.upsertOtpRecord(email, { consumed: true });
        throw new AppError(
          'This OTP has expired. Please request a new verification code.',
          400,
          'OTP_EXPIRED'
        );
      }

      if (record.attempts >= maxAttempts) {
        throw new AppError(
          'Maximum verification attempts exceeded. Please request a new OTP.',
          429,
          'OTP_MAX_ATTEMPTS'
        );
      }

      const candidateHash = hashOtp(email, otp, secret);
      const matches = crypto.timingSafeEqual(
        Buffer.from(candidateHash, 'hex'),
        Buffer.from(record.otpHash, 'hex')
      );

      if (!matches) {
        const nextAttempts = record.attempts + 1;
        await store.upsertOtpRecord(email, { attempts: nextAttempts });
        const remainingAttempts = Math.max(0, maxAttempts - nextAttempts);
        throw new AppError(
          `Invalid OTP code. ${remainingAttempts} attempt(s) remaining.`,
          400,
          'OTP_INVALID',
          { remainingAttempts }
        );
      }

      await store.upsertOtpRecord(email, { consumed: true });
      const user = await store.findUserByIdentifier(email);
      user.isVerified = true;
      await store.saveUser(user);

      return {
        verified: true,
        email,
        user: sanitizeUser(user),
        nextRoute: '/login',
      };
    },

    async acknowledgeWelcomeNotice(userId) {
      const user = await store.findUserById(userId);
      if (!user) {
        throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
      }
      user.hasSeenWelcomeNotice = true;
      await store.saveUser(user);
      return sanitizeUser(user);
    },
  };
}
