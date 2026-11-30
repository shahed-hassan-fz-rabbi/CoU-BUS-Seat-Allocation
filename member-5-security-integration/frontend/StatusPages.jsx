import { Link } from 'react-router-dom';

export function Unauthorized({ user }) {
  return (
    <div className="auth-layout single-center">
      <section className="auth-card wide-card">
        <span className="badge badge-warn">Access Denied</span>
        <h2>Unauthorized Page</h2>
        <p className="muted">
          Your current role (<strong>{user?.role || 'Guest'}</strong>) does not have
          permission to open this screen.
        </p>
        <Link to="/profile" className="btn-primary link-btn">
          Return to Profile
        </Link>
      </section>
    </div>
  );
}

export function AccountSuspended() {
  return (
    <div className="auth-layout single-center">
      <section className="auth-card wide-card">
        <span className="badge badge-danger">Account Suspended</span>
        <h2>Session Revoked</h2>
        <p className="muted">
          Your CoU Bus Seat Allocation account has been suspended and active tokens
          were invalidated. Please contact the Comilla University Transport Office.
        </p>
        <Link to="/login" className="btn-secondary link-btn">
          Back to Sign In
        </Link>
      </section>
    </div>
  );
}
