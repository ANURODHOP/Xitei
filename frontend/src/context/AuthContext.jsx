import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../utils/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const getToken = () => localStorage.getItem('access_token') || localStorage.getItem('token');

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return null;
    }

    try {
      const res = await axios.get(`${API_URL}/api/auth/validate-token/`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data?.valid) {
        setUser(res.data);
        setAuthLoading(false);
        return res.data;
      }
      setUser(null);
      setAuthLoading(false);
      return null;
    } catch {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('token');
      setUser(null);
      setAuthLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithTokens = useCallback(
    async (access, refresh) => {
      if (access) localStorage.setItem('access_token', access);
      if (refresh) localStorage.setItem('refresh_token', refresh);
      setAuthLoading(true);
      return refreshUser();
    },
    [refreshUser]
  );

  const logout = useCallback(() => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated: Boolean(user),
        isAdmin: Boolean(user?.is_staff || user?.is_superuser),
        isDeliveryPerson: Boolean(user?.is_delivery_person),
        deliveryProfile: user?.delivery_profile || null,
        authLoading,
        refreshUser,
        loginWithTokens,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
