import { sendSuccess } from '../../server/src/utils/httpError.js';

export function createUserController(userService) {
  return {
    async getMe(req, res, next) {
      try {
        const data = await userService.getProfile(req.user.userId);
        return sendSuccess(res, { message: 'User profile retrieved.', data });
      } catch (err) {
        return next(err);
      }
    },

    async updateMe(req, res, next) {
      try {
        const user = await userService.updateOwnProfile(req.user.userId, req.body);
        return sendSuccess(res, {
          message: 'Profile updated successfully.',
          data: { user },
        });
      } catch (err) {
        return next(err);
      }
    },

    async getMyBookings(req, res, next) {
      try {
        const data = await userService.getMyBookings(
          req.user.userId,
          req.headers.authorization
        );
        return sendSuccess(res, { message: 'Booking history retrieved.', data });
      } catch (err) {
        return next(err);
      }
    },

    async getMyTrustStatus(req, res, next) {
      try {
        const data = await userService.getMyTrustStatus(
          req.user.userId,
          req.headers.authorization
        );
        return sendSuccess(res, { message: 'Trust status retrieved.', data });
      } catch (err) {
        return next(err);
      }
    },
  };
}
