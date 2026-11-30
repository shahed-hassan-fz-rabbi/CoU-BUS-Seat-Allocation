import { useCallback, useEffect, useState } from 'react';
import {
  createCheckerAssignments,
  listAdminUsers,
  listCheckerAssignments,
  listTrips,
} from './adminApi.js';

export default function CheckerTripAssignment() {
  const [checkers, setCheckers] = useState([]);
  const [trips, setTrips] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [checkerId, setCheckerId] = useState('');
  const [selectedTrips, setSelectedTrips] = useState([]);
  const [assignedDate, setAssignedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersData, tripsData, assignmentsData] = await Promise.all([
        listAdminUsers({ role: 'Checker' }),
        listTrips(),
        listCheckerAssignments(),
      ]);
      const checkerList = usersData.users || [];
      setCheckers(checkerList);
      if (checkerList.length > 0 && !checkerId) {
        setCheckerId(checkerList[0].id);
      }
      setTrips(tripsData.trips || []);
      setAssignments(assignmentsData.assignments || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [checkerId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleTrip(tripId) {
    setSelectedTrips((prev) =>
      prev.includes(tripId) ? prev.filter((id) => id !== tripId) : [...prev, tripId]
    );
  }

  function handlePreSubmit(event) {
    event.preventDefault();
    setFeedback({ type: '', text: '' });
    if (!checkerId || selectedTrips.length === 0 || !assignedDate) {
      setFeedback({
        type: 'error',
        text: 'Select a Checker, a date, and at least one bus trip.',
      });
      return;
    }
    setConfirmOpen(true);
  }

  async function confirmAssignment() {
    setSubmitting(true);
    try {
      const res = await createCheckerAssignments({
        checkerId,
        tripIds: selectedTrips,
        assignedDate,
      });
      setFeedback({ type: 'success', text: res.message });
      setSelectedTrips([]);
      setConfirmOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedChecker = checkers.find((c) => c.id === checkerId);

  return (
    <div className="stack">
      <section className="panel narrow-panel">
        <div className="card-eyebrow">Fleet Dispatch</div>
        <h1>Assign Checker to Bus Trips</h1>
        <p className="muted">
          Link verified Checker accounts to scheduled Comilla University bus trips.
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

        {loading ? (
          <p className="muted">Loading checkers and trips...</p>
        ) : checkers.length === 0 ? (
          <div className="empty-state">
            <p className="muted">
              No users currently hold the Checker role. Promote a user to Checker in
              Users &amp; Roles first.
            </p>
          </div>
        ) : (
          <form onSubmit={handlePreSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="checker-select">Checker Account</label>
              <select
                id="checker-select"
                value={checkerId}
                onChange={(e) => setCheckerId(e.target.value)}
              >
                {checkers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.profile.fullName} ({c.studentId})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="assign-date">Trip Date</label>
              <input
                id="assign-date"
                type="date"
                value={assignedDate}
                onChange={(e) => setAssignedDate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Bus Trips</label>
              <div className="checklist">
                {trips.map((trip) => (
                  <label key={trip.tripId} className="checklist-item">
                    <input
                      type="checkbox"
                      checked={selectedTrips.includes(trip.tripId)}
                      onChange={() => toggleTrip(trip.tripId)}
                    />
                    <span>
                      <strong>{trip.busNumber}</strong> &mdash; {trip.route} (
                      {trip.departureTime})
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" className="btn-primary btn-lg">
              Assign Selected Trips
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <div className="card-eyebrow">Active Roster</div>
        <h2>Scheduled Checker Assignments</h2>
        {assignments.length === 0 ? (
          <div className="empty-state">
            <p className="muted">No Checker trip assignments scheduled yet.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Checker</th>
                  <th>Trip ID</th>
                  <th>Bus &amp; Route</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a._id || a.assignmentCode || a.id}>
                    <td>{a.assignedDate}</td>
                    <td>{a.checkerName}</td>
                    <td>
                      <code>{a.tripId}</code>
                    </td>
                    <td>
                      {a.busNumber} &middot; {a.route}
                    </td>
                    <td>
                      <span className="status-pill status-confirmed">{a.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {confirmOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="card-eyebrow">Schedule Confirmation</div>
            <h2>Confirm Trip Assignment</h2>
            <p className="muted">
              Assign <strong>{selectedChecker?.profile?.fullName}</strong> to{' '}
              <strong>{selectedTrips.join(', ')}</strong> on{' '}
              <strong>{assignedDate}</strong>?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={confirmAssignment}
                disabled={submitting}
              >
                {submitting ? 'Assigning...' : 'Confirm Assignment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
