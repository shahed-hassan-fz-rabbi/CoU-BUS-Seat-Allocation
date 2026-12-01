import { sendSuccess } from '../../server/src/utils/httpError.js';

export function createOtpController(otpService) {
  return {
    async register(req, res, next) {
      try {
        const result = await otpService.registerUser(req.body);
        return sendSuccess(res, {
          status: 201,
          message:
            'Account registered in MongoDB. Please verify the OTP sent to your university email.',
          data: result,
        });
      } catch (err) {
        return next(err);
      }
    },

    async sendOtp(req, res, next) {
      try {
        const result = await otpService.sendOtp(req.body?.email);
        return sendSuccess(res, {
          message: 'Verification OTP sent to your university email.',
          data: result,
        });
      } catch (err) {
        return next(err);
      }
    },

    async verifyOtp(req, res, next) {
      try {
        const result = await otpService.verifyOtp({
          email: req.body?.email,
          otp: req.body?.otp,
        });
        return sendSuccess(res, {
          message: 'Email verified successfully. You can now sign in.',
          data: result,
        });
      } catch (err) {
        return next(err);
      }
    },

    async acknowledgeWelcomeNotice(req, res, next) {
      try {
        const user = await otpService.acknowledgeWelcomeNotice(req.user.userId);
        return sendSuccess(res, {
          message: 'Welcome notice acknowledged.',
          data: { user },
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
