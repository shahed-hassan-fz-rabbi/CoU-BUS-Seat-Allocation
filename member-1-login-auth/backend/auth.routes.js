import { Router } from 'express';

export function createAuthRoutes(authController) {
  const router = Router();
  router.post('/login', (req, res, next) => authController.login(req, res, next));
  return router;
}
