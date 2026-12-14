import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import GoogleLoginButton from './googleLoginButton';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/api';

const LoginForm = () => {
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('oauth_error')) {
      return 'Google sign-in could not be completed. Please try again or sign in with email and password.';
    }
    return null;
  });
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const response = await axios.post(`${API_URL}/api/auth/login/`, {
        emailOrUsername,
        password,
      });
      const loggedUser = await loginWithTokens(response.data.access, response.data.refresh);
      if (loggedUser?.is_delivery_person) {
        navigate('/delivery');
      } else if (loggedUser?.is_staff) {
        navigate('/admin');
      } else {
        navigate('/home');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <main className="flex-grow flex items-center justify-center px-4 py-10">
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden max-w-md w-full shadow-xs">
          <div className="bg-blue-800 px-8 py-5 text-white">
            <h1 className="text-xl font-extrabold">Sign in to Xitei</h1>
            <p className="text-xs text-blue-100 mt-1">
              Access your cart, wishlist, and real-time order tracking.
            </p>
          </div>

          <div className="p-8">
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Email or Username
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  value={emailOrUsername}
                  onChange={(e) => setEmailOrUsername(e.target.value)}
                  placeholder="you@example.com or username"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-transparent"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-bold rounded transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400 uppercase font-semibold">or</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            <div className="flex justify-center">
              <GoogleLoginButton />
            </div>

            <p className="mt-6 text-center text-sm text-slate-600">
              New to Xitei?{' '}
              <Link to="/register" className="font-bold text-blue-700 hover:underline">
                Create your account
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default LoginForm;
