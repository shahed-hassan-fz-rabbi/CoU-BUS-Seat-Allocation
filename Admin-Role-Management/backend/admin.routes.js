import { Router } from 'express';
import { ADMIN_ROLES } from '../../server/src/config/constants.js';

export function createAdminRoutes(adminController, authenticate, authorizeRole) {
  const router = Router();
  router.use(authenticate, authorizeRole(ADMIN_ROLES));

  router.get('/users', (req, res, next) => adminController.listUsers(req, res, next));
  router.post(
    '/users',
    authorizeRole(['Super Admin']),
    (req, res, next) => adminController.createUser(req, res, next)
  );
  router.patch('/users/:id/role', (req, res, next) =>
    adminController.updateUserRole(req, res, next)
  );
  router.get('/trips', (req, res, next) => adminController.listTrips(req, res, next));
  router.get('/checker-assignments', (req, res, next) =>
    adminController.listCheckerAssignments(req, res, next)
  );
  router.post('/checker-assignments', (req, res, next) =>
    adminController.createCheckerAssignments(req, res, next)
  );
  router.get('/audit-logs', (req, res, next) =>
    adminController.listAuditLogs(req, res, next)
  );

  return router;
}
