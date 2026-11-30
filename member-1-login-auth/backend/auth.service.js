import { ROLE_REDIRECT_MAP } from '../../server/src/config/constants.js';
import { sanitizeUser, signToken } from '../../server/src/utils/crypto.js';
import { AppError } from '../../server/src/utils/httpError.js';
import { createTrackerAuthAdapter } from './trackerAuth.adapter.js';

export function createAuthService(store, adapter = createTrackerAuthAdapter(store)) {
  return {
    async login({ identifier, password }) {
      const trimmedIdentifier = String(identifier || '').trim();
      const rawPassword = String(password || '');

      if (!trimmedIdentifier || !rawPassword) {
        throw new AppError(
          'Email/username and password are required.',
          400,
          'VALIDATION_ERROR'
        );
      }

      if (rawPassword.length < 6) {
        throw new AppError(
          'Password must be at least 6 characters long.',
          400,
          'VALIDATION_ERROR'
        );
      }

      const user = await adapter.authenticate(trimmedIdentifier, rawPassword);
      if (!user) {
        throw new AppError(
          'Invalid email/username or password.',
          401,
          'INVALID_CREDENTIALS'
        );
      }

      if (user.isSuspended) {
        throw new AppError(
          'Your CoU Bus account is suspended. Contact the Transport Office.',
          403,
          'ACCOUNT_SUSPENDED'
        );
      }

      if (!user.isVerified) {
        throw new AppError(
          'First-time web portal login requires email OTP verification.',
          403,
          'OTP_VERIFICATION_REQUIRED',
          { requiresOtp: true, email: user.email }
        );
      }

      const token = signToken({
        userId: String(user._id || user.id),
        studentId: user.studentId,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion,
      });

      return {
        token,
        user: sanitizeUser(user),
        redirectTo: ROLE_REDIRECT_MAP[user.role] || '/profile',
      };
    },
  };
}
