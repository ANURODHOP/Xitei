import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Footer = () => {
  const { isAuthenticated, isAdmin } = useAuth();

  return (
    <footer className="bg-white border-t border-gray-200 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-2 text-lg font-bold text-gray-900">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-gray-900 text-white text-xs font-bold">
                X
              </span>
              <span>Xitei</span>
            </Link>
            <p className="mt-3 text-sm text-gray-500 leading-relaxed">
              Practical everyday commerce with real-time stock accuracy, fast fulfillment, and Stripe-secured checkout.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-3">Shop</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li>
                <Link to="/home" className="hover:text-gray-900 transition-colors">All Products</Link>
              </li>
              <li>
                <Link to="/home?sort=featured" className="hover:text-gray-900 transition-colors">Featured Items</Link>
              </li>
              <li>
                <Link to="/home?sort=newest" className="hover:text-gray-900 transition-colors">New Arrivals</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-3">Customer Care</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to="/account" className="hover:text-gray-900 transition-colors">My Account</Link>
                  </li>
                  <li>
                    <Link to="/orders" className="hover:text-gray-900 transition-colors">Order History</Link>
                  </li>
                  <li>
                    <Link to="/cart" className="hover:text-gray-900 transition-colors">Shopping Cart</Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login" className="hover:text-gray-900 transition-colors">Sign In</Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-gray-900 transition-colors">Create Account</Link>
                  </li>
                </>
              )}
              {isAdmin && (
                <li>
                  <Link to="/admin" className="hover:text-gray-900 transition-colors font-medium">Admin Portal</Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-gray-900 uppercase tracking-wider mb-3">Trust &amp; Security</h3>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>Verified live stock counts</li>
              <li>256-bit Stripe checkout</li>
              <li>Instant order confirmation</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <span>&copy; {new Date().getFullYear()} Xitei Commerce. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link to="/home" className="hover:text-gray-600 transition-colors">Catalog</Link>
            <Link to="/account" className="hover:text-gray-600 transition-colors">Account</Link>
            <Link to="/cart" className="hover:text-gray-600 transition-colors">Cart</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
