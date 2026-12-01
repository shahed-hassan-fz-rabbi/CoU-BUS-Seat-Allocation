import { useEffect, useState } from 'react';
import { apiRequest } from '../../client/src/shared/apiClient.js';

export default function CheckerBoardingVerification() {
  const [data, setData] = useState(null);
  const [bookingId, setBookingId] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    apiRequest('/api/checker/boarding-verification')
      .then((res) => setData(res.data))
      .catch((err) => setFeedback({ type: 'error', text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  async function handleVerify(event) {
    event.preventDefault();
    setFeedback({ type: '', text: '' });
    if (!bookingId.trim()) {
      setFeedback({ type: 'error', text: 'Enter a passenger Booking ID to verify.' });
      return;
    }

    setVerifying(true);
    try {
      const res = await apiRequest('/api/checker/boarding-verification', {
        method: 'POST',
        body: JSON.stringify({ bookingId: bookingId.trim() }),
      });
      setFeedback({ type: 'success', text: res.message });
      setBookingId('');
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setVerifying(false);
    }
  }

  if (loading) return <div className="panel">Loading Checker Console...</div>;

  return (
    <div className="grid-two">
      <section className="panel">
        <div className="card-eyebrow">Checker Operations</div>
        <h1>Boarding Verification Console</h1>
        <p className="muted">
          Verify passenger seat reservations before boarding the assigned bus.
        </p>

        {feedback.text && (
          <div
            className={`alert ${
              feedback.type === 'error' ? 'alert-error' : 'alert-success'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <form onSubmit={handleVerify} className="form-stack">
          <div className="form-group">
            <label htmlFor="bookingId">Passenger Booking ID</label>
            <input
              id="bookingId"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary btn-lg" disabled={verifying}>
            {verifying ? 'Verifying...' : 'Verify Boarding Ticket'}
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="card-eyebrow">Today&apos;s Schedule</div>
        <h2>Assigned Bus Trips</h2>
        {data?.assignedTrips?.length ? (
          <div className="stack">
            {data.assignedTrips.map((trip) => (
              <div
                key={trip._id || trip.assignmentCode || trip.id}
                className="trip-card"
              >
                <strong>{trip.busNumber}</strong>
                <span>{trip.route}</span>
                <small>
                  Date: {trip.assignedDate} &middot; Status: {trip.status}
                </small>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p className="muted">No trips assigned to your account yet.</p>
          </div>
        )}
      </section>
    </div>
  );
}
