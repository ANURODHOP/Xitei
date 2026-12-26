import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { AddressProvider } from './context/AddressContext';

import ScrollToTop from './components/ScrollToTop';
import MobileBottomNav from './components/MobileBottomNav';
import Landing from './components/Landing';
import RegisterForm from './components/Register';
import LoginForm from './components/Login';
import OTPForm from './components/OTPForm';
import Products from './components/Products';
import OAuthSuccess from './components/OAuthSuccess';
import ProtectedRoute from './components/ProtectedRoute';

import ProductDetail from './pages/ProductDetail';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import AccountOrdersPage from './pages/AccountOrdersPage';
import AdminDashboard from './pages/AdminDashboard';
import OrderTrackingPage from './pages/OrderTrackingPage';
import DeliveryDashboard from './pages/DeliveryDashboard';

const App = () => {
  return (
    <AuthProvider>
      <AddressProvider>
        <CartProvider>
          <WishlistProvider>
            <ToastContainer position="top-center" autoClose={2500} hideProgressBar newestOnTop />
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/register" element={<RegisterForm />} />
                <Route path="/login" element={<LoginForm />} />
                <Route path="/otp" element={<OTPForm />} />
                <Route path="/oauth-success" element={<OAuthSuccess />} />

                <Route path="/home" element={<Products />} />
                <Route path="/products" element={<Products />} />
                <Route path="/products/:id" element={<ProductDetail />} />

                <Route
                  path="/cart"
                  element={
                    <ProtectedRoute>
                      <CartPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <ProtectedRoute>
                      <CheckoutPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders"
                  element={
                    <ProtectedRoute>
                      <AccountOrdersPage defaultTab="orders" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/orders/:id/track"
                  element={
                    <ProtectedRoute>
                      <OrderTrackingPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/wishlist"
                  element={
                    <ProtectedRoute>
                      <AccountOrdersPage defaultTab="wishlist" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/account"
                  element={
                    <ProtectedRoute>
                      <AccountOrdersPage defaultTab="profile" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/addresses"
                  element={
                    <ProtectedRoute>
                      <AccountOrdersPage defaultTab="addresses" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/delivery"
                  element={
                    <ProtectedRoute requireDelivery>
                      <DeliveryDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
              </Routes>
              <MobileBottomNav />
            </BrowserRouter>
          </WishlistProvider>
        </CartProvider>
      </AddressProvider>
    </AuthProvider>
  );
};

export default App;
