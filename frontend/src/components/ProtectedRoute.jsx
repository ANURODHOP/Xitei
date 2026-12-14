import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({
  authenticatedComponent: AuthComponent,
  unauthenticatedComponent: UnauthComponent,
  requireAdmin = false,
  requireDelivery = false,
  children,
}) => {
  const { isAuthenticated, isAdmin, isDeliveryPerson, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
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

  if (requireDelivery && !isDeliveryPerson) {
    return <Navigate to="/home" replace />;
  }

  return children || null;
};

export default ProtectedRoute;
