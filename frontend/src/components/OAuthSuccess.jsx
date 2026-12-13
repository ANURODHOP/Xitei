import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function OAuthSuccess() {
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();

  useEffect(() => {
    const finishOAuth = async () => {
      const params = new URLSearchParams(window.location.search);
      const access = params.get('access');
      const refresh = params.get('refresh');
      if (access) {
        await loginWithTokens(access, refresh);
        navigate('/home', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    };
    finishOAuth();
  }, [loginWithTokens, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 text-sm text-gray-600">
      Completing sign in...
    </div>
  );
}

export default OAuthSuccess;
