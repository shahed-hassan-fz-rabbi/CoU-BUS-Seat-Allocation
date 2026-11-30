import { apiRequest } from '../../client/src/shared/apiClient.js';

export async function createStaffAccount(payload) {
  return apiRequest('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function listAdminUsers({ search = '', role = 'All' } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (role && role !== 'All') params.set('role', role);
  const res = await apiRequest(`/api/admin/users?${params.toString()}`);
  return res.data;
}

export async function updateUserRole(userId, role) {
  return apiRequest(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function suspendUserAccount(userId, reason) {
  return apiRequest(`/api/admin/users/${userId}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export async function unsuspendUserAccount(userId) {
  return apiRequest(`/api/admin/users/${userId}/unsuspend`, {
    method: 'POST',
    body: '{}',
  });
}

export async function listTrips() {
  const res = await apiRequest('/api/admin/trips');
  return res.data;
}

export async function listCheckerAssignments() {
  const res = await apiRequest('/api/admin/checker-assignments');
  return res.data;
}

export async function createCheckerAssignments({ checkerId, tripIds, assignedDate }) {
  return apiRequest('/api/admin/checker-assignments', {
    method: 'POST',
    body: JSON.stringify({ checkerId, tripIds, assignedDate }),
  });
}

export async function listAuditLogs() {
  const res = await apiRequest('/api/admin/audit-logs');
  return res.data;
}
