import { NavLink } from 'react-router-dom';

export default function PortalLayout({ user, onLogout, children }) {
  const isAdmin = ['Transport Admin', 'Super Admin'].includes(user?.role);
  const isChecker = user?.role === 'Checker';

  return (
    <div className="portal-shell">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand brand-light">
            <div className="brand-mark">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10" />
                <path d="M2 16h20v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2Z" />
                <circle cx="7" cy="20" r="1.5" />
                <circle cx="17" cy="20" r="1.5" />
              </svg>
            </div>
            <div>
              <strong>CoU Bus Portal</strong>
              <span>Seat Allocation</span>
            </div>
          </div>

          <nav className="side-nav" aria-label="Portal Navigation">
            <p className="nav-section">Rider Workspace</p>
            <NavLink to="/profile" className="nav-item">
              My Profile &amp; Standing
            </NavLink>
            <NavLink to="/profile/edit" className="nav-item">
              Travel Preferences
            </NavLink>
            <NavLink to="/bookings" className="nav-item">
              Booking History
            </NavLink>

            {isChecker && (
              <>
                <p className="nav-section">Boarding Operations</p>
                <NavLink to="/checker" className="nav-item">
                  Boarding Verification
                </NavLink>
              </>
            )}

            {isAdmin && (
              <>
                <p className="nav-section">Administration</p>
                <NavLink to="/admin/users" className="nav-item">
                  Users &amp; Roles
                </NavLink>
                <NavLink to="/admin/checker-assignments" className="nav-item">
                  Checker Assignments
                </NavLink>
              </>
            )}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="avatar">
              {(user?.profile?.fullName || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="user-meta">
              <strong>{user?.profile?.fullName || user?.username}</strong>
              <span>{user?.role}</span>
            </div>
          </div>
          <button type="button" className="btn-logout" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div>
            <span className="topbar-sub">Comilla University Transport Authority</span>
            <h2 className="topbar-title">Bus Seat Allocation System</h2>
          </div>
          <div className="topbar-right">
            <span className="role-pill">{user?.role}</span>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
