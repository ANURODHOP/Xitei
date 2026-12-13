import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Footer = () => {
  const { isAuthenticated, isAdmin } = useAuth();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-auto bg-slate-900 text-slate-300">
      <button
        type="button"
        onClick={scrollToTop}
        className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 tracking-wide transition-colors cursor-pointer"
      >
        Back to top
      </button>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded bg-amber-400 text-slate-900 text-sm font-extrabold">
                X
              </span>
              <span>Xitei</span>
            </Link>
            <p className="mt-3 text-sm text-slate-400 leading-relaxed">
              Your commercial everyday marketplace with real-time stock verification, fast delivery, and encrypted Stripe checkout.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Shop Categories</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/home" className="hover:text-amber-400 transition-colors">All Products</Link>
              </li>
              <li>
                <Link to="/home?sort=featured" className="hover:text-amber-400 transition-colors">Featured Picks</Link>
              </li>
              <li>
                <Link to="/home?sort=popular" className="hover:text-amber-400 transition-colors">Best Sellers</Link>
              </li>
              <li>
                <Link to="/home?sort=newest" className="hover:text-amber-400 transition-colors">New Arrivals</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Your Account</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              {isAuthenticated ? (
                <>
                  <li>
                    <Link to="/account" className="hover:text-amber-400 transition-colors">Account Profile</Link>
                  </li>
                  <li>
                    <Link to="/orders" className="hover:text-amber-400 transition-colors">Order History</Link>
                  </li>
                  <li>
                    <Link to="/wishlist" className="hover:text-amber-400 transition-colors">Saved Wishlist</Link>
                  </li>
                  <li>
                    <Link to="/cart" className="hover:text-amber-400 transition-colors">Shopping Cart</Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link to="/login" className="hover:text-amber-400 transition-colors">Sign In</Link>
                  </li>
                  <li>
                    <Link to="/register" className="hover:text-amber-400 transition-colors">Create Account</Link>
                  </li>
                </>
              )}
              {isAdmin && (
                <li>
                  <Link to="/admin" className="text-orange-400 hover:text-orange-300 font-semibold transition-colors">
                    Admin Operations Portal
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Buyer Protection</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>Live atomic inventory locking</li>
              <li>256-bit Stripe-secured payments</li>
              <li>Instant order confirmation email</li>
              <li>One-click eligible order cancellation</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>&copy; {new Date().getFullYear()} Xitei Marketplace. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link to="/home" className="hover:text-slate-300 transition-colors">Catalog</Link>
            <Link to="/orders" className="hover:text-slate-300 transition-colors">Orders</Link>
            <Link to="/cart" className="hover:text-slate-300 transition-colors">Cart</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
