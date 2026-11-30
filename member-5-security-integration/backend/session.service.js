import { sanitizeUser, verifyToken } from '../../server/src/utils/crypto.js';
import { AppError } from '../../server/src/utils/httpError.js';

export function createSessionService(store) {
  return {
    async verifySessionToken(token) {
      const payload = verifyToken(token);
      if (!payload || !payload.userId) {
        return {
          valid: false,
          status: 401,
          code: 'INVALID_TOKEN',
          message: 'Invalid or expired authentication token.',
        };
      }

      const user = await store.findUserById(payload.userId);
      if (!user) {
        return {
          valid: false,
          status: 401,
          code: 'USER_NOT_FOUND',
          message: 'Account no longer exists.',
        };
      }

      if (user.isSuspended) {
        return {
          valid: false,
          status: 403,
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account has been suspended. Active sessions have been revoked.',
        };
      }

      if (payload.tokenVersion !== user.tokenVersion) {
        return {
          valid: false,
          status: 401,
          code: 'SESSION_REVOKED',
          message: 'Session has been invalidated. Please sign in again.',
        };
      }

      return { valid: true, user, payload };
    },

    async logoutUser(userId) {
      const user = await store.findUserById(userId);
      if (!user) {
        throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
      }
      user.tokenVersion += 1;
      await store.saveUser(user);
      return sanitizeUser(user);
    },

    async suspendUser({ actor, targetUserId, reason = 'Transport policy violation' }) {
      const target = await store.findUserById(targetUserId);
      if (!target) {
        throw new AppError('Target user not found.', 404, 'USER_NOT_FOUND');
      }
      if (String(target._id) === actor.userId) {
        throw new AppError(
          'Administrators cannot suspend their own active account.',
          400,
          'SELF_SUSPEND_FORBIDDEN'
        );
      }
      if (target.role === 'Super Admin' && actor.role !== 'Super Admin') {
        throw new AppError(
          'Only Super Admin can suspend another Super Admin.',
          403,
          'SUPER_ADMIN_REQUIRED'
        );
      }

      target.isSuspended = true;
      target.tokenVersion += 1;
      await store.saveUser(target);

      await store.addAuditLog({
        action: 'USER_SUSPENDED',
        actorId: actor.userId,
        actorRole: actor.role,
        targetUserId: target._id,
        details: { reason },
      });

      return sanitizeUser(target);
    },

    async unsuspendUser({ actor, targetUserId }) {
      const target = await store.findUserById(targetUserId);
      if (!target) {
        throw new AppError('Target user not found.', 404, 'USER_NOT_FOUND');
      }
      target.isSuspended = false;
      await store.saveUser(target);

      await store.addAuditLog({
        action: 'USER_UNSUSPENDED',
        actorId: actor.userId,
        actorRole: actor.role,
        targetUserId: target._id,
        details: {},
      });

      return sanitizeUser(target);
    },

    async getCheckerVerificationScreen(checkerId) {
      const [checker, assignedTrips] = await Promise.all([
        store.findUserById(checkerId),
        store.listAssignments({ checkerId }),
      ]);
      return {
        checker: sanitizeUser(checker),
        assignedTrips,
      };
    },

    async verifyPassengerBoarding({ bookingId }) {
      const trimmed = String(bookingId || '').trim();
      if (!trimmed) {
        throw new AppError('bookingId is required.', 400, 'VALIDATION_ERROR');
      }
      const booking = await store.findBookingById(trimmed);
      if (!booking) {
        throw new AppError('Booking ticket not found.', 404, 'BOOKING_NOT_FOUND');
      }
      if (booking.status === 'Cancelled') {
        throw new AppError(
          'Cannot board with a cancelled booking.',
          400,
          'BOOKING_CANCELLED'
        );
      }
      booking.boarded = true;
      await booking.save();
      return booking.toObject();
    },
  };
}
