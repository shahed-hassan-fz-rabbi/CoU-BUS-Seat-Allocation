import { useEffect, useState } from 'react';
import { fetchMyBookings, fetchMyTrustStatus } from './userApi.js';

const STATUS_TABS = ['All', 'Confirmed', 'Completed', 'Cancelled'];

export default function BookingHistory() {
  const [bookings, setBookings] = useState([]);
  const [trust, setTrust] = useState(null);
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchMyBookings(), fetchMyTrustStatus()])
      .then(([bookingRes, trustRes]) => {
        if (!mounted) return;
        setBookings(bookingRes.all || []);
        setTrust(trustRes);
      })
      .catch((err) => {
        if (mounted) setError(err.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <div className="panel">Loading booking history...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const filtered =
    filter === 'All' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="stack">
      {trust && (
        <section className="panel compact-panel">
          <div className="inline-summary">
            <span>
              <strong>Standing:</strong> {trust.standing} ({trust.trustScore}/
              {trust.maxScore} pts)
            </span>
            <span>
              <strong>Penalty Points:</strong> {trust.penaltyPoints}
            </span>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-header wrap-header">
          <div>
            <div className="card-eyebrow">Reservations</div>
            <h1>Seat Booking History</h1>
            <p className="muted">Current and historical reservations across CoU buses.</p>
          </div>
          <div className="tab-pills" role="tablist" aria-label="Filter bookings">
            {STATUS_TABS.map((status) => (
              <button
                key={status}
                type="button"
                className={`tab-pill ${filter === status ? 'active' : ''}`}
                onClick={() => setFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <p className="muted">No seat bookings recorded for this status.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Schedule</th>
                  <th>Bus &amp; Route</th>
                  <th>Boarding</th>
                  <th>Seat</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.bookingId}>
                    <td>
                      <code>{item.bookingId}</code>
                    </td>
                    <td>
                      {item.travelDate}
                      <div className="sub-cell">{item.departureTime}</div>
                    </td>
                    <td>
                      {item.busName}
                      <div className="sub-cell">{item.route}</div>
                    </td>
                    <td>{item.boardingPoint}</td>
                    <td>
                      {item.seatNumber} ({item.seatType})
                    </td>
                    <td>
                      <span
                        className={`status-pill status-${item.status.toLowerCase()}`}
                      >
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
