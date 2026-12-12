// Route guard: checks session and optional allowedRoles, redirecting unauthorized users cleanly.
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="status-message">Checking session...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback = user.role === 'client' ? '/portal' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
}
