import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ErrorState, FullPageLoader } from './StateViews';

export function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, loading, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="page-container animate-in">
        <ErrorState
          forbidden
          title="Administrator access required"
          message={`Your current role (${user?.role}) cannot access the Admin Console. Contact your workspace administrator if you need elevated permissions.`}
          action={
            <Link to="/dashboard" className="btn btn-primary">
              Back to Dashboard
            </Link>
          }
        />
      </div>
    );
  }

  return children;
}
