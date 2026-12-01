import { sendSuccess } from '../../server/src/utils/httpError.js';

export function createAdminController(adminService) {
  return {
    async createUser(req, res, next) {
      try {
        const data = await adminService.createUserBySuperAdmin({
          actor: req.user,
          payload: req.body,
        });
        return sendSuccess(res, {
          status: 201,
          message: `${data.user.role} account created for ${data.user.email}.`,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listUsers(req, res, next) {
      try {
        const data = await adminService.listUsers(req.query);
        return sendSuccess(res, { message: 'Users retrieved.', data });
      } catch (err) {
        return next(err);
      }
    },

    async updateUserRole(req, res, next) {
      try {
        const data = await adminService.updateUserRole({
          actor: req.user,
          targetUserId: req.params.id,
          newRole: req.body?.role,
        });
        return sendSuccess(res, {
          message: `Role updated to ${data.user.role}.`,
          data,
        });
      } catch (err) {
        return next(err);
      }
    },

    async listTrips(_req, res, next) {
      try {
        const trips = await adminService.listTrips();
        return sendSuccess(res, {
          message: 'Bus trips retrieved.',
          data: { trips },
        });
      } catch (err) {
        return next(err);
      }
    },

    async listCheckerAssignments(req, res, next) {
      try {
        const assignments = await adminService.listCheckerAssignments({
          checkerId: req.query?.checkerId,
        });
        return sendSuccess(res, {
          message: 'Checker assignments retrieved.',
          data: { assignments },
        });
      } catch (err) {
        return next(err);
      }
    },

    async createCheckerAssignments(req, res, next) {
      try {
        const assignments = await adminService.assignCheckerToTrips({
          actor: req.user,
          checkerId: req.body?.checkerId,
          tripId: req.body?.tripId,
          tripIds: req.body?.tripIds,
          assignedDate: req.body?.assignedDate,
        });
        return sendSuccess(res, {
          status: 201,
          message: `Assigned Checker to... ${assignments.length} trip(s).`,
          data: { assignments },
        });
      } catch (err) {
        return next(err);
      }
    },

    async listAuditLogs(_req, res, next) {
      try {
        const logs = await adminService.listAuditLogs();
        return sendSuccess(res, {
          message: 'Audit logs retrieved.',
          data: { logs },
        });
      } catch (err) {
        return next(err);
      }
    },
  };
}
