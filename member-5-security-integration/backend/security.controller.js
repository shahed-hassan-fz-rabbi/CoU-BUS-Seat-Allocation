import { sendSuccess } from '../../server/src/utils/httpError.js';

export function createSecurityController(sessionService) {
  return {
    async logout(req, res, next) {
      try {
        await sessionService.logoutUser(req.user.userId);
        return sendSuccess(res, {
          message: 'Logged out and active session token invalidated.',
          data: null,
        });
      } catch (err) {
        return next(err);
      }
    },

    async suspendUser(req, res, next) {
      try {
        const user = await sessionService.suspendUser({
          actor: req.user,
          targetUserId: req.params.id,
          reason: req.body?.reason,
        });
        return sendSuccess(res, {
          message: `User ${user.email} suspended and active sessions invalidated.`,
          data: { user },
        });
      } catch (err) {
        return next(err);
      }
    },

    async unsuspendUser(req, res, next) {
      try {
        const user = await sessionService.unsuspendUser({
          actor: req.user,
          targetUserId: req.params.id,
        });
        return sendSuccess(res, {
          message: `User ${user.email} restored.`,
          data: { user },
        });
      } catch (err) {
        return next(err);
      }
    },

    async getCheckerScreen(req, res, next) {
      try {
        const data = await sessionService.getCheckerVerificationScreen(req.user.userId);
        return sendSuccess(res, {
          message: 'Checker boarding verification console ready.',
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async verifyBoarding(req, res, next) {
      try {
        const booking = await sessionService.verifyPassengerBoarding({
          bookingId: req.body?.bookingId,
        });
        return sendSuccess(res, {
          message: `Ticket ${booking.bookingId} verified for boarding.`,
          data: { booking },
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
