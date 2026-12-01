import { Router } from 'express';

export function createUserRoutes(userController, authenticate) {
  const router = Router();
  router.use(authenticate);

  router.get('/me', (req, res, next) => userController.getMe(req, res, next));
  router.put('/me', (req, res, next) => userController.updateMe(req, res, next));
  router.get('/me/bookings', (req, res, next) =>
    userController.getMyBookings(req, res, next)
  );
  router.get('/me/trust-status', (req, res, next) =>
    userController.getMyTrustStatus(req, res, next)
  );

  return router;
}
