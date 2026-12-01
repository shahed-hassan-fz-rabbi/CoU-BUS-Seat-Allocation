import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMyProfile, fetchMyTrustStatus } from './userApi.js';

export default function Profile() {
  const [user, setUser] = useState(null);
  const [trust, setTrust] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([fetchMyProfile(), fetchMyTrustStatus()])
      .then(([profileRes, trustRes]) => {
        if (!mounted) return;
        setUser(profileRes.user);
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

  if (loading) return <div className="panel">Loading profile...</div>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const scorePct = trust
    ? Math.max(0, Math.min(100, Math.round((trust.trustScore / trust.maxScore) * 100)))
    : 100;

  return (
    <div className="stack">
      <section className="panel profile-banner">
        <div className="profile-identity">
          <div className="profile-avatar-lg">
            {(user.profile.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="card-eyebrow">Verified Rider Profile</div>
            <h1>{user.profile.fullName}</h1>
            <p className="muted">
              ID: <strong>{user.studentId}</strong> &middot;{' '}
              {user.profile.department || 'General'} &middot; {user.email}
            </p>
          </div>
        </div>
        <Link to="/profile/edit" className="btn-primary">
          Edit Preferences
        </Link>
      </section>

      <div className="grid-two">
        <section className="panel">
          <div className="panel-header">
            <div>
              <div className="card-eyebrow">Travel Settings</div>
              <h2>Boarding &amp; Contact Information</h2>
            </div>
          </div>

          <dl className="detail-grid">
            <div className="detail-item">
              <dt>Tracker Account ID</dt>
              <dd>{user.couTrackerId || user.studentId}</dd>
            </div>
            <div className="detail-item">
              <dt>Portal Role</dt>
              <dd>{user.role}</dd>
            </div>
            <div className="detail-item">
              <dt>Default Boarding Point</dt>
              <dd>{user.profile.defaultBoardingPoint}</dd>
            </div>
            <div className="detail-item">
              <dt>Preferred Seat Type</dt>
              <dd>{user.profile.preferredSeatType}</dd>
            </div>
            <div className="detail-item">
              <dt>Contact Phone</dt>
              <dd>{user.profile.phone}</dd>
            </div>
            <div className="detail-item">
              <dt>Emergency Contact</dt>
              <dd>{user.profile.emergencyContact || 'Not added yet'}</dd>
            </div>
          </dl>
        </section>

        {trust && (
          <section className="panel">
            <div className="panel-header">
              <div>
                <div className="card-eyebrow">Account Standing</div>
                <h2>Trust Score &amp; Penalties</h2>
              </div>
              <span
                className={`status-pill ${
                  trust.activePenaltyWarning ? 'pill-warn' : 'pill-ok'
                }`}
              >
                {trust.standing}
              </span>
            </div>

            <div className="trust-progress-wrap">
              <div className="trust-score-row">
                <strong>{trust.trustScore}</strong>
                <span>/ {trust.maxScore} Trust Points</span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${
                    scorePct < 70 ? 'fill-warn' : 'fill-ok'
                  }`}
                  style={{ width: `${scorePct}%` }}
                />
              </div>
            </div>

            <div className="kpi-row">
              <div className="kpi-card">
                <strong>{trust.penaltyPoints}</strong>
                <span>Penalty Points</span>
              </div>
              <div className="kpi-card">
                <strong>{trust.noShowCount}</strong>
                <span>No-Shows</span>
              </div>
              <div className="kpi-card">
                <strong>{trust.lateCancellationCount}</strong>
                <span>Late Cancels</span>
              </div>
            </div>

            {trust.activePenaltyWarning && trust.warningMessage && (
              <div className="alert alert-warn">{trust.warningMessage}</div>
            )}

            <div className="panel-footer">
              <Link to="/bookings" className="btn-secondary">
                View Booking History &rarr;
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
