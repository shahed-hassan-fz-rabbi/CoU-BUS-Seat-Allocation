/**
 * Member 3 — Integration Adapter for Group 2 (Booking History) & Group 3 (Trust/Penalty).
 */
export function createExternalModulesAdapter(store) {
  return {
    async fetchUserBookings(userId, authHeader) {
      const url = process.env.BOOKING_SERVICE_URL;
      if (url) {
        const res = await fetch(`${url}/users/${userId}/bookings`, {
          headers: authHeader ? { Authorization: authHeader } : {},
        });
        if (!res.ok) throw new Error('Failed to retrieve booking history.');
        const json = await res.json();
        return json.data || [];
      }
      return store.getBookingsForUser(userId);
    },
    //Zarin 

    async fetchUserTrustStatus(userId, authHeader) {
      const url = process.env.TRUST_SERVICE_URL;
      if (url) {
        const res = await fetch(`${url}/users/${userId}/trust-status`, {
          headers: authHeader ? { Authorization: authHeader } : {},
        });
        if (!res.ok) throw new Error('Failed to retrieve trust status.');
        const json = await res.json();
        return json.data || null;
      }
      return store.getTrustStatusForUser(userId);
    },
  };
}
