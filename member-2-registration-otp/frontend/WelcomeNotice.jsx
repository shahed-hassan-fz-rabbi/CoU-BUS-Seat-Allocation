import { useState } from 'react';
import { apiRequest, saveStoredSession } from '../../client/src/shared/apiClient.js';

export default function WelcomeNotice({ user, onAcknowledged }) {
  const [submitting, setSubmitting] = useState(false);

  if (!user || user.hasSeenWelcomeNotice) {
    return null;
  }

  async function handleAcknowledge() {
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/users/me/welcome-notice', {
        method: 'PATCH',
      });
      const updatedUser = res.data.user;
      saveStoredSession({ user: updatedUser });
      if (onAcknowledged) onAcknowledged(updatedUser);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="card-eyebrow">Welcome to Campus Transit</div>
        <h2>CoU Bus Seat Allocation</h2>
        <p className="muted">
          Your account is verified and ready for the campus bus seat-booking
          portal. Please review these quick guidelines before booking:
        </p>
        <ul className="notice-list">
          <li>Keep your default boarding stop and seat preference up to date.</li>
          <li>Arrive at your designated stop at least 10 minutes before departure.</li>
          <li>Present your Booking ID to the bus Checker during boarding.</li>
        </ul>
        <div className="modal-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={handleAcknowledge}
            disabled={submitting}
          >
            {submitting ? 'Saving...' : 'Get Started'}
          </button>
        </div>
      </div>
    </div>
  );
}
