import { apiRequest } from '../../client/src/shared/apiClient.js';

export async function loginWithTracker({ identifier, password }) {
  const payload = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  return payload.data;
}

export async function logoutSession() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}
