import crypto from 'node:crypto';
import { ALLOWED_ROLES } from '../../server/src/config/constants.js';
import { hashPassword, sanitizeUser } from '../../server/src/utils/crypto.js';
import { AppError } from '../../server/src/utils/httpError.js';
import { validateAccountFields } from '../../server/src/utils/validators.js';

const STAFF_ROLES = ['Checker', 'Transport Admin', 'Super Admin'];

export function createAdminService(store) {
  return {
    async createUserBySuperAdmin({ actor, payload = {} }) {
      if (actor.role !== 'Super Admin') {
        throw new AppError(
          'Only a Super Admin can create staff or administrator accounts.',
          403,
          'SUPER_ADMIN_REQUIRED'
        );
      }

      const normalized = {
        fullName: String(payload.fullName || '').trim(),
        studentId: String(payload.studentId || '').trim(),
        department: String(payload.department || 'Transport Office').trim(),
        username: String(payload.username || '').trim().toLowerCase(),
        email: String(payload.email || '').trim().toLowerCase(),
        phone: String(payload.phone || '').trim(),
        emergencyContact: String(payload.emergencyContact || '').trim(),
        role: String(payload.role || '').trim(),
        password: String(payload.password || ''),
      };

      const errors = validateAccountFields(normalized);
      if (!STAFF_ROLES.includes(normalized.role)) {
        errors.push(`Super Admin account creation supports: ${STAFF_ROLES.join(', ')}.`);
      }

      if (errors.length > 0) {
        throw new AppError(errors[0], 400, 'VALIDATION_ERROR', null, errors);
      }

      const conflict = await store.findConflictUser(normalized);
      if (conflict) {
        throw new AppError(
          'An account with this email, username, or ID already exists.',
          409,
          'DUPLICATE_ACCOUNT'
        );
      }

      const user = await store.createUser({
        couTrackerId: `TRK-${normalized.studentId}`,
        studentId: normalized.studentId,
        username: normalized.username,
        email: normalized.email,
        passwordHash: hashPassword(normalized.password),
        role: normalized.role,
        isVerified: true,
        isSuspended: false,
        hasSeenWelcomeNotice: true,
        tokenVersion: 1,
        profile: {
          fullName: normalized.fullName,
          department: normalized.department,
          phone: normalized.phone,
          defaultBoardingPoint: 'Campus Gate',
          preferredSeatType: 'Front',
          emergencyContact: normalized.emergencyContact,
        },
      });

      const auditLog = await store.addAuditLog({
        action: 'USER_CREATED_BY_SUPER_ADMIN',
        actorId: actor.userId,
        actorRole: actor.role,
        targetUserId: user._id,
        details: { role: normalized.role, email: normalized.email },
      });

      return { user: sanitizeUser(user), auditLog };
    },
    async listUsers({ search = '', role = '', page = 1, limit = 50 } = {}) {
      const result = await store.listUsers({ search, role, page, limit });
      return {
        users: result.users.map(sanitizeUser),
        total: result.total,
        page: result.page,
        limit: result.limit,
        allowedRoles: ALLOWED_ROLES,
      };
    },

    async updateUserRole({ actor, targetUserId, newRole }) {
      if (!ALLOWED_ROLES.includes(newRole)) {
        throw new AppError(
          `Invalid role "${newRole}". Allowed: ${ALLOWED_ROLES.join(', ')}.`,
          400,
          'INVALID_ROLE'
        );
      }

      const target = await store.findUserById(targetUserId);
      if (!target) {
        throw new AppError('Target user not found.', 404, 'USER_NOT_FOUND');
      }

      if (String(target._id) === actor.userId && actor.role !== 'Super Admin') {
        throw new AppError(
          'Administrators cannot modify their own role.',
          403,
          'SELF_ROLE_CHANGE_FORBIDDEN'
        );
      }

      if (
        (target.role === 'Super Admin' || newRole === 'Super Admin') &&
        actor.role !== 'Super Admin'
      ) {
        throw new AppError(
          'Only a Super Admin can assign or modify Super Admin privileges.',
          403,
          'SUPER_ADMIN_REQUIRED'
        );
      }

      const previousRole = target.role;
      target.role = newRole;
      await store.saveUser(target);

      const auditLog = await store.addAuditLog({
        action: 'ROLE_UPDATED',
        actorId: actor.userId,
        actorRole: actor.role,
        targetUserId: target._id,
        details: { previousRole, newRole },
      });

      return { user: sanitizeUser(target), auditLog };
    },

    async listTrips() {
      return store.listTrips();
    },

    async listCheckerAssignments({ checkerId = '' } = {}) {
      return store.listAssignments({ checkerId });
    },

    async assignCheckerToTrips({ actor, checkerId, tripIds, tripId, assignedDate }) {
      const targetTrips = Array.isArray(tripIds)
        ? tripIds
        : tripId
          ? [tripId]
          : [];

      if (!checkerId || targetTrips.length === 0) {
        throw new AppError(
          'checkerId and at least one tripId are required.',
          400,
          'VALIDATION_ERROR'
        );
      }

      const dateStr = String(assignedDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        throw new AppError('assignedDate must use YYYY-MM-DD format.', 400, 'INVALID_DATE');
      }

      const checker = await store.findUserById(checkerId);
      if (!checker) {
        throw new AppError('Checker account not found.', 404, 'CHECKER_NOT_FOUND');
      }

      if (checker.role !== 'Checker') {
        throw new AppError(
          `User ${checker.profile.fullName} has role "${checker.role}". Only Checker accounts can be assigned to trips.`,
          400,
          'INVALID_CHECKER_ROLE'
        );
      }

      if (checker.isSuspended) {
        throw new AppError(
          'Cannot assign trips to a suspended Checker account.',
          400,
          'CHECKER_SUSPENDED'
        );
      }

      const uniqueTripIds = [...new Set(targetTrips.map((id) => String(id).trim()))];
      const resolvedTrips = [];

      for (const id of uniqueTripIds) {
        const trip = await store.findTripById(id);
        if (!trip) {
          throw new AppError(`Unknown bus trip ID: ${id}`, 400, 'INVALID_TRIP_ID');
        }
        const duplicate = await store.findDuplicateAssignment({
          checkerId: checker._id,
          tripId: id,
          assignedDate: dateStr,
        });
        if (duplicate) {
          throw new AppError(
            `Checker ${checker.profile.fullName} is already assigned to ${id} on ${dateStr}.`,
            409,
            'DUPLICATE_ASSIGNMENT'
          );
        }
        resolvedTrips.push(trip);
      }

      const entries = resolvedTrips.map((trip) => ({
        assignmentCode: `ASN-${crypto.randomUUID().slice(0, 8)}`,
        checkerId: checker._id,
        checkerName: checker.profile.fullName,
        tripId: trip.tripId,
        busNumber: trip.busNumber,
        route: trip.route,
        assignedDate: dateStr,
        assignedBy: actor.userId,
        status: 'Scheduled',
      }));

      const created = await store.createAssignments(entries);

      await store.addAuditLog({
        action: 'CHECKER_TRIPS_ASSIGNED',
        actorId: actor.userId,
        actorRole: actor.role,
        targetUserId: checker._id,
        details: { tripIds: uniqueTripIds, assignedDate: dateStr },
      });

      return created;
    },

    async listAuditLogs() {
      return store.listAuditLogs();
    },
  };
}
