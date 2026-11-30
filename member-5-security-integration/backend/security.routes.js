import { Router } from 'express';
import { ADMIN_ROLES } from '../../server/src/config/constants.js';

export function registerSecurityRoutes(
  app,
  controller,
  authenticate,
  authorizeRole
) {
  app.post('/api/auth/logout', authenticate, (req, res, next) =>
    controller.logout(req, res, next)
  );

  const adminRouter = Router();
  adminRouter.use(authenticate, authorizeRole(ADMIN_ROLES));
  adminRouter.post('/users/:id/suspend', (req, res, next) =>
    controller.suspendUser(req, res, next)
  );
  adminRouter.post('/users/:id/unsuspend', (req, res, next) =>
    controller.unsuspendUser(req, res, next)
  );
  app.use('/api/admin', adminRouter);

  const checkerRouter = Router();
  checkerRouter.use(authenticate, authorizeRole(['Checker']));
  checkerRouter.get('/boarding-verification', (req, res, next) =>
    controller.getCheckerScreen(req, res, next)
  );
  checkerRouter.post('/boarding-verification', (req, res, next) =>
    controller.verifyBoarding(req, res, next)
  );
  app.use('/api/checker', checkerRouter);
}
