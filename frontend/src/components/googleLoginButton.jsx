import React from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { API_URL } from '../utils/api';

const GoogleLoginButton = () => {
  const handleSuccess = () => {
    window.location.href = `${API_URL}/api/auth/social/login/google-oauth2/`;
  };

  const handleError = () => {
    console.error('Google Login Failed');
  };

  return (
    <GoogleLogin
      onSuccess={handleSuccess}
      onError={handleError}
      text="continue_with"
      shape="rectangular"
      theme="outline"
    />
  );
};

export default GoogleLoginButton;
