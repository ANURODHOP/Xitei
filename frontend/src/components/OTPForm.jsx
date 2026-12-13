import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/api';

const OTPForm = () => {
  const [otp, setOtp] = useState(['', '', '', '']);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const inputs = useRef([]);
  const location = useLocation();
  const navigate = useNavigate();
  const { loginWithTokens } = useAuth();
  const email = location.state?.email || '';

  useEffect(() => {
    if (!email) {
      navigate('/register');
    }
  }, [email, navigate]);

  const handleChange = (e, index) => {
    const value = e.target.value;
    if (isNaN(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(0, 1);
    setOtp(newOtp);

    if (value && index < 3) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const paste = e.clipboardData.getData('text').trim();
    if (paste.length === 4 && !isNaN(paste)) {
      setOtp(paste.split(''));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const fullOtp = otp.join('');

    if (fullOtp.length !== 4) {
      setError('Please enter the 4-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(`${API_URL}/api/auth/verify-otp/`, {
        email,
        otp: fullOtp,
      });
      await loginWithTokens(response.data.access, response.data.refresh);
      navigate('/home');
    } catch (err) {
      setError(err.response?.data?.error || 'OTP verification failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar />

      <main className="flex-grow flex items-center justify-center px-4 py-12">
        <div className="bg-white border border-gray-200 rounded-lg p-8 max-w-md w-full shadow-xs">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold text-gray-900">Verify your email</h1>
            <p className="text-sm text-gray-500 mt-1">
              Enter the 4-digit code sent to <span className="font-medium text-gray-800">{email}</span>
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-xs font-medium text-red-700 text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} onPaste={handlePaste}>
            <div className="flex justify-center gap-3 mb-6">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  type="text"
                  inputMode="numeric"
                  value={digit}
                  onChange={(e) => handleChange(e, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  ref={(el) => (inputs.current[index] = el)}
                  maxLength={1}
                  aria-label={`OTP digit ${index + 1}`}
                  className="w-12 h-12 text-center text-xl font-bold border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                  required
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-gray-900 hover:bg-black text-white text-sm font-semibold rounded-md transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Verifying...' : 'Verify & Complete Sign Up'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-gray-500">
            Wrong email?{' '}
            <Link to="/register" className="font-semibold text-gray-900 hover:underline">
              Start over
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OTPForm;
