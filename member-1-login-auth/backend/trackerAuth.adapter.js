import { verifyPassword } from '../../server/src/utils/crypto.js';

/**
 * Member 1 — Existing CoU Bus Tracker / MongoDB Auth Adapter (FR-G1-01).
 */
export function createTrackerAuthAdapter(store) {
  return {
    async authenticate(identifier, password) {
      const trackerUrl = process.env.TRACKER_AUTH_URL;
      if (trackerUrl) {
        const res = await fetch(trackerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier, password }),
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json.data || json.user || null;
      }

      const user = await store.findUserByIdentifier(identifier);
      if (!user) return null;
      if (!verifyPassword(password, user.passwordHash)) return null;
      return user;
    },
  };
}
