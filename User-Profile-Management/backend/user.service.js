import {
  OFFICIAL_BOARDING_POINTS,
  SEAT_PREFERENCES,
} from '../../server/src/config/constants.js';
import { sanitizeUser } from '../../server/src/utils/crypto.js';
import { AppError } from '../../server/src/utils/httpError.js';
import { isValidBdPhone } from '../../server/src/utils/validators.js';
import { createExternalModulesAdapter } from './externalModules.adapter.js';

export function createUserService(
  store,
  externalAdapter = createExternalModulesAdapter(store)
) {
  return {
    async getProfile(userId) {
      const user = await store.findUserById(userId);
      if (!user) {
        throw new AppError('User profile not found.', 404, 'USER_NOT_FOUND');
      }
      return {
        user: sanitizeUser(user),
        meta: {
          officialBoardingPoints: OFFICIAL_BOARDING_POINTS,
          seatPreferences: SEAT_PREFERENCES,
        },
      };
    },

    async updateOwnProfile(userId, payload = {}) {
      const user = await store.findUserById(userId);
      if (!user) {
        throw new AppError('User profile not found.', 404, 'USER_NOT_FOUND');
      }

      const errors = [];
      const patch = {};

      if (payload.defaultBoardingPoint !== undefined) {
        const bp = String(payload.defaultBoardingPoint).trim();
        if (!OFFICIAL_BOARDING_POINTS.includes(bp)) {
          errors.push(`defaultBoardingPoint must be one of: ${OFFICIAL_BOARDING_POINTS.join(', ')}.`);
        } else {
          patch.defaultBoardingPoint = bp;
        }
      }

      if (payload.preferredSeatType !== undefined) {
        const seat = String(payload.preferredSeatType).trim();
        if (!SEAT_PREFERENCES.includes(seat)) {
          errors.push(`preferredSeatType must be one of: ${SEAT_PREFERENCES.join(', ')}.`);
        } else {
          patch.preferredSeatType = seat;
        }
      }

      if (payload.phone !== undefined) {
        const phone = String(payload.phone).trim();
        if (!isValidBdPhone(phone)) {
          errors.push('phone must be a valid 11-digit BD mobile number (01XXXXXXXXX).');
        } else {
          patch.phone = phone;
        }
      }

      if (payload.emergencyContact !== undefined) {
        const emergency = String(payload.emergencyContact).trim();
        if (emergency && !isValidBdPhone(emergency)) {
          errors.push('emergencyContact must be a valid 11-digit BD mobile number (01XXXXXXXXX).');
        } else {
          patch.emergencyContact = emergency;
        }
      }

      if (errors.length > 0) {
        throw new AppError(errors[0], 400, 'VALIDATION_ERROR', null, errors);
      }
      if (Object.keys(patch).length === 0) {
        throw new AppError('No updatable profile fields provided.', 400, 'VALIDATION_ERROR');
      }

      Object.assign(user.profile, patch);
      await store.saveUser(user);
      return sanitizeUser(user);
    },

    async getMyBookings(userId, authHeader) {
      const bookings = await externalAdapter.fetchUserBookings(userId, authHeader);
      return {
        current: bookings.filter((b) => b.isCurrent),
        previous: bookings.filter((b) => !b.isCurrent),
        all: bookings,
      };
    },

    async getMyTrustStatus(userId, authHeader) {
      return externalAdapter.fetchUserTrustStatus(userId, authHeader);
    },
  };
}
