import { apiRequest } from '../../client/src/shared/apiClient.js';

export async function fetchMyProfile() {
  const res = await apiRequest('/api/users/me');
  return res.data;
}

export async function updateMyProfile(updates) {
  const res = await apiRequest('/api/users/me', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.data;
}

export async function fetchMyBookings() {
  const res = await apiRequest('/api/users/me/bookings');
  return res.data;
}

export async function fetchMyTrustStatus() {
  const res = await apiRequest('/api/users/me/trust-status');
  return res.data;
}
