import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({
  authenticatedComponent: AuthComponent,
  unauthenticatedComponent: UnauthComponent,
  requireAdmin = false,
  children,
}) => {
  const { isAuthenticated, isAdmin, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-500">
        Loading...
      </div>
    );
  }

  if (AuthComponent && UnauthComponent) {
    return isAuthenticated ? <AuthComponent /> : <UnauthComponent />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/home" replace />;
  }

  return children || null;
};

export default ProtectedRoute;
