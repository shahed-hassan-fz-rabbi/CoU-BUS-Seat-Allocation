const TOKEN_KEY = "cou_g6_auth_token";

// Use sessionStorage so Rider & Checker can stay logged in side-by-side in two tabs
export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

export function clearAuthToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export async function apiRequest(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({
    success: false,
    message: "Invalid server response",
    messageBn: "সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।",
  }));

  return { ok: res.ok, status: res.status, data };
}
