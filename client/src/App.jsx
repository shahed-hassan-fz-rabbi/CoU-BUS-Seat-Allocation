import { useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import PortalLayout from './shared/PortalLayout.jsx';
import {
  apiRequest,
  clearStoredSession,
  getStoredSession,
  registerSessionInvalidHandler,
} from './shared/apiClient.js';

const jsxModules = import.meta.glob('../../member-*/frontend/*.jsx', {
  eager: true,
});

function pickExport(pathSuffix, exportName = 'default') {
  const entry = Object.entries(jsxModules).find(([key]) =>
    key.endsWith(pathSuffix)
  );
  return entry ? entry[1][exportName] : null;
}

const Login = pickExport('member-1-login-auth/frontend/Login.jsx');
const Register = pickExport('member-2-registration-otp/frontend/Register.jsx');
const VerifyOTP = pickExport('member-2-registration-otp/frontend/VerifyOTP.jsx');
const WelcomeNotice = pickExport(
  'member-2-registration-otp/frontend/WelcomeNotice.jsx'
);
const Profile = pickExport('member-3-profile-history/frontend/Profile.jsx');
const EditProfile = pickExport('member-3-profile-history/frontend/EditProfile.jsx');
const BookingHistory = pickExport(
  'member-3-profile-history/frontend/BookingHistory.jsx'
);
const AdminUsers = pickExport('member-4-admin-roles/frontend/AdminUsers.jsx');
const CheckerTripAssignment = pickExport(
  'member-4-admin-roles/frontend/CheckerTripAssignment.jsx'
);
const CheckerBoardingVerification = pickExport(
  'member-5-security-integration/frontend/CheckerBoardingVerification.jsx'
);
const ProtectedRoute = pickExport(
  'member-5-security-integration/frontend/ProtectedRoute.jsx'
);
const RoleBasedRoute = pickExport(
  'member-5-security-integration/frontend/RoleBasedRoute.jsx'
);
const Unauthorized = pickExport(
  'member-5-security-integration/frontend/StatusPages.jsx',
  'Unauthorized'
);
const AccountSuspended = pickExport(
  'member-5-security-integration/frontend/StatusPages.jsx',
  'AccountSuspended'
);

function BaseReadyPage() {
  const loadedFolders = [
    Login && 'member-1-login-auth',
    Register && 'member-2-registration-otp',
    Profile && 'member-3-profile-history',
    AdminUsers && 'member-4-admin-roles',
    ProtectedRoute && 'member-5-security-integration',
  ].filter(Boolean);

  return (
    <div className="auth-layout single-center">
      <section className="auth-card wide-card">
        <div className="card-eyebrow">Base Infrastructure Ready</div>
        <h2>CoU Bus Seat Allocation</h2>
        <p className="muted">
          Core client, Express API, and MongoDB connection are active. Merge member
          feature branches to enable portal pages.
        </p>
        <p className="muted">
          Active modules: {loadedFolders.length ? loadedFolders.join(', ') : 'None'}
        </p>
      </section>
    </div>
  );
}

function AppRoutes() {
  const navigate = useNavigate();
  const [session, setSession] = useState(() => getStoredSession());

  useEffect(() => {
    registerSessionInvalidHandler((code) => {
      setSession(null);
      navigate(code === 'ACCOUNT_SUSPENDED' ? '/suspended' : '/login', {
        replace: true,
      });
    });
  }, [navigate]);

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local credentials even if token already expired
    } finally {
      clearStoredSession();
      setSession(null);
      navigate('/login', { replace: true });
    }
  }

  function renderProtected(element) {
    const content = (
      <PortalLayout user={session?.user} onLogout={handleLogout}>
        {WelcomeNotice && (
          <WelcomeNotice
            user={session?.user}
            onAcknowledged={(updatedUser) =>
              setSession((prev) => ({ ...prev, user: updatedUser }))
            }
          />
        )}
        {element}
      </PortalLayout>
    );

    if (ProtectedRoute) {
      return (
        <ProtectedRoute user={session?.user} token={session?.token}>
          {content}
        </ProtectedRoute>
      );
    }

    return session?.token && session?.user ? (
      content
    ) : (
      <Navigate to="/login" replace />
    );
  }

  function renderRoleProtected(allowedRoles, element) {
    if (RoleBasedRoute) {
      return (
        <RoleBasedRoute user={session?.user} allowedRoles={allowedRoles}>
          {element}
        </RoleBasedRoute>
      );
    }
    return allowedRoles.includes(session?.user?.role) ? (
      element
    ) : (
      <Navigate to="/profile" replace />
    );
  }

  const defaultRoute = Login
    ? session
      ? '/profile'
      : '/login'
    : '/base';

  return (
    <Routes>
      <Route path="/base" element={<BaseReadyPage />} />
      {Login && (
        <Route
          path="/login"
          element={<Login onLoginSuccess={(data) => setSession(data)} />}
        />
      )}
      {Register && <Route path="/register" element={<Register />} />}
      {VerifyOTP && <Route path="/verify-otp" element={<VerifyOTP />} />}
      {Unauthorized && (
        <Route path="/unauthorized" element={<Unauthorized user={session?.user} />} />
      )}
      {AccountSuspended && (
        <Route path="/suspended" element={<AccountSuspended />} />
      )}

      {Profile && <Route path="/profile" element={renderProtected(<Profile />)} />}
      {EditProfile && (
        <Route
          path="/profile/edit"
          element={renderProtected(
            <EditProfile
              onUserUpdated={(updatedUser) =>
                setSession((prev) => ({ ...prev, user: updatedUser }))
              }
            />
          )}
        />
      )}
      {BookingHistory && (
        <Route path="/bookings" element={renderProtected(<BookingHistory />)} />
      )}

      {CheckerBoardingVerification && (
        <Route
          path="/checker"
          element={renderProtected(
            renderRoleProtected(['Checker'], <CheckerBoardingVerification />)
          )}
        />
      )}

      {AdminUsers && (
        <Route
          path="/admin/users"
          element={renderProtected(
            renderRoleProtected(
              ['Transport Admin', 'Super Admin'],
              <AdminUsers user={session?.user} />
            )
          )}
        />
      )}
      {CheckerTripAssignment && (
        <Route
          path="/admin/checker-assignments"
          element={renderProtected(
            renderRoleProtected(
              ['Transport Admin', 'Super Admin'],
              <CheckerTripAssignment />
            )
          )}
        />
      )}

      <Route path="*" element={<Navigate to={defaultRoute} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
