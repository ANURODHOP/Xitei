import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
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
        const loggedUser = await loginWithTokens(access, refresh);
        if (loggedUser) {
          toast.success('Signed in with Google');
          if (loggedUser.is_delivery_person) {
            navigate('/delivery', { replace: true });
          } else if (loggedUser.is_staff) {
            navigate('/admin', { replace: true });
          } else {
            navigate('/home', { replace: true });
          }
          return;
        }
      }
      navigate('/login?oauth_error=google_auth_failed', { replace: true });
    };
    finishOAuth();
  }, [loginWithTokens, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
      Completing Google sign in...
    </div>
  );
}

export default OAuthSuccess;
