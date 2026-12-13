import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const LogoutButton = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <button
      id="logout-button"
      type="button"
      onClick={handleLogout}
      className="px-3.5 py-2 text-sm font-medium text-gray-700 hover:text-red-700 hover:bg-red-50 border border-gray-200 rounded-md transition-colors cursor-pointer"
    >
      Sign out
    </button>
  );
};

export default LogoutButton;
