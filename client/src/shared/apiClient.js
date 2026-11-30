const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

let onSessionInvalid = null;

export function registerSessionInvalidHandler(handler) {
  onSessionInvalid = handler;
}

export function getStoredSession() {
  const token = localStorage.getItem('cou_bus_token');
  const rawUser = localStorage.getItem('cou_bus_user');
  if (!token || !rawUser) return null;
  try {
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return null;
  }
}

export function saveStoredSession({ token, user }) {
  if (token) localStorage.setItem('cou_bus_token', token);
  if (user) localStorage.setItem('cou_bus_user', JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem('cou_bus_token');
  localStorage.removeItem('cou_bus_user');
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('cou_bus_token');
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const payload = await response.json().catch(() => ({
    success: false,
    message: 'Unable to parse server response.',
  }));

  if (!response.ok || !payload.success) {
    if (
      token &&
      (payload.code === 'ACCOUNT_SUSPENDED' ||
        payload.code === 'SESSION_REVOKED' ||
        payload.code === 'INVALID_TOKEN')
    ) {
      clearStoredSession();
      if (onSessionInvalid) {
        onSessionInvalid(payload.code, payload.message);
      }
    }

    const err = new Error(payload.message || 'Request failed.');
    err.code = payload.code || 'API_ERROR';
    err.status = response.status;
    err.data = payload.data || null;
    err.errors = payload.errors || [];
    throw err;
  }

  return payload;
}
