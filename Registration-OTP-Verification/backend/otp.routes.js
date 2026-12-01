import { Router } from 'express';

export function createOtpRoutes(otpController) {
  const router = Router();
  router.post('/register', (req, res, next) => otpController.register(req, res, next));
  router.post('/send-otp', (req, res, next) => otpController.sendOtp(req, res, next));
  router.post('/verify-otp', (req, res, next) => otpController.verifyOtp(req, res, next));
  return router;
}
