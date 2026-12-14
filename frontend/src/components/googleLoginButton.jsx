import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/api';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

const GoogleLoginButton = () => {
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleServerRedirect = () => {
    const origin = window.location.origin;
    window.location.href = `${API_URL}/api/auth/social/login/google-oauth2/?frontend_origin=${encodeURIComponent(
      origin
    )}`;
  };

  const handleSuccess = async (credentialResponse) => {
    const credential = credentialResponse?.credential;
    if (!credential) {
      handleServerRedirect();
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await axios.post(`${API_URL}/api/auth/google/`, { credential });
      const loggedUser = await loginWithTokens(res.data.access, res.data.refresh);
      toast.success('Signed in with Google');
      if (loggedUser?.is_delivery_person) {
        navigate('/delivery', { replace: true });
      } else if (loggedUser?.is_staff) {
        navigate('/admin', { replace: true });
      } else {
        navigate('/home', { replace: true });
      }
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Could not complete instant Google sign-in. Trying browser redirect...';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleError = () => {
    setErrorMsg('Google popup was blocked or closed. Use the direct button below.');
  };

  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      {errorMsg && (
        <p className="text-xs font-medium text-red-600 text-center bg-red-50 border border-red-200 rounded px-3 py-1.5 w-full">
          {errorMsg}
        </p>
      )}

      {GOOGLE_CLIENT_ID && (
        <div className="w-full flex justify-center min-h-[42px]">
          {loading ? (
            <div className="w-full py-2.5 text-center text-xs font-semibold text-slate-600 border border-slate-300 rounded bg-slate-50">
              Signing you in with Google...
            </div>
          ) : (
            <GoogleLogin
              onSuccess={handleSuccess}
              onError={handleError}
              text="continue_with"
              shape="rectangular"
              theme="outline"
              size="large"
              width="320"
            />
          )}
        </div>
      )}

      <button
        type="button"
        onClick={handleServerRedirect}
        disabled={loading}
        className="w-full py-2 px-3 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
          />
        </svg>
        <span>Continue with Google (Browser Redirect)</span>
      </button>
    </div>
  );
};

export default GoogleLoginButton;
