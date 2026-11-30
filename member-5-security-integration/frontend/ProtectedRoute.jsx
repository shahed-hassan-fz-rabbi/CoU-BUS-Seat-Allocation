import { Navigate, useLocation } from 'react-router-dom';

export default function ProtectedRoute({ user, token, children }) {
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user.isSuspended) {
    return <Navigate to="/suspended" replace />;
  }

  return children;
}
