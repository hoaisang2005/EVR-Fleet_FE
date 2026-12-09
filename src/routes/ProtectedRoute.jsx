import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import LoadingSpinner from '@components/common/LoadingSpinner';

const getRoleHomePath = (role) => {
  switch ((role || '').toUpperCase()) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'STAFF':
      return '/staff/dashboard';
    default:
      return '/';
  }
};

const ProtectedRoute = ({ children, requiredRole = null }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <LoadingSpinner />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredRole) {
    const userRole = (user.role || '').toUpperCase();
    const expectedRole = requiredRole.toUpperCase();
    if (userRole !== expectedRole) {
      return <Navigate to={getRoleHomePath(userRole)} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;

