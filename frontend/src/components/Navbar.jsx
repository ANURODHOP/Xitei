import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const Navbar = ({ searchTerm, onSearchChange, onOpenCart }) => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { getTotalItems } = useCart();
  const [localSearch, setLocalSearch] = useState(searchTerm || '');
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const totalItems = getTotalItems();
  const controlled = typeof onSearchChange === 'function';
  const currentQuery = controlled ? (searchTerm ?? '') : localSearch;

  const handleSearchInput = (e) => {
    const val = e.target.value;
    if (controlled) {
      onSearchChange(val);
    } else {
      setLocalSearch(val);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = currentQuery.trim();
    if (!controlled || location.pathname !== '/home') {
      navigate(q ? `/home?search=${encodeURIComponent(q)}` : '/home');
    }
    setMobileOpen(false);
  };

  const handleCartClick = () => {
    if (typeof onOpenCart === 'function') {
      onOpenCart();
    } else {
      navigate('/cart');
    }
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand + primary links */}
        <div className="flex items-center gap-6 shrink-0">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight text-gray-900">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gray-900 text-white text-sm font-bold">
              X
            </span>
            <span>Xitei</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
            <Link
              to="/home"
              className={`px-3 py-1.5 rounded-md transition-colors ${
                location.pathname === '/home' || location.pathname === '/products'
                  ? 'bg-gray-100 text-gray-900'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Shop
            </Link>
            {isAuthenticated && (
              <Link
                to="/orders"
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  location.pathname === '/orders' || location.pathname === '/account'
                    ? 'bg-gray-100 text-gray-900'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                Orders
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  location.pathname.startsWith('/admin')
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Admin
              </Link>
            )}
          </nav>
        </div>

        {/* Search Bar (Desktop) */}
        <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-lg">
          <div className="relative w-full">
            <input
              type="text"
              value={currentQuery}
              onChange={handleSearchInput}
              placeholder="Search products, categories, or SKUs..."
              aria-label="Search products"
              className="w-full pl-9 pr-20 py-2 text-sm bg-gray-50 border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition-colors"
            />
            <svg
              className="absolute left-3 top-2.5 h-4 w-4 text-gray-400 pointer-events-none"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 px-2.5 py-1 text-xs font-medium bg-gray-900 text-white rounded hover:bg-black transition-colors cursor-pointer"
            >
              Search
            </button>
          </div>
        </form>

        {/* Right actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isAuthenticated && (
            <button
              type="button"
              onClick={handleCartClick}
              className="relative inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors cursor-pointer"
              aria-label="Open cart"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                />
              </svg>
              <span className="hidden sm:inline">Cart</span>
              {totalItems > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-bold bg-gray-900 text-white rounded-full">
                  {totalItems}
                </span>
              )}
            </button>
          )}

          {isAuthenticated ? (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/account"
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
              >
                {user?.username || 'Account'}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-2 text-sm font-medium text-gray-600 hover:text-red-700 hover:bg-red-50 border border-gray-200 rounded-md transition-colors cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-md transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 text-sm font-semibold bg-gray-900 text-white rounded-md hover:bg-black transition-colors"
              >
                Create account
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            className="md:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Search + Drawer */}
      <div className="md:hidden px-4 pb-3 border-t border-gray-100 bg-white pt-2.5">
        <form onSubmit={handleSearchSubmit} className="relative">
          <input
            type="text"
            value={currentQuery}
            onChange={handleSearchInput}
            placeholder="Search products..."
            className="w-full pl-9 pr-16 py-2 text-sm bg-gray-50 border border-gray-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-gray-900"
          />
          <svg
            className="absolute left-3 top-2.5 h-4 w-4 text-gray-400 pointer-events-none"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <button
            type="submit"
            className="absolute right-1.5 top-1.5 px-2.5 py-1 text-xs font-medium bg-gray-900 text-white rounded"
          >
            Go
          </button>
        </form>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-3 flex flex-col gap-1 text-sm font-medium">
          <Link to="/home" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded-md text-gray-700 hover:bg-gray-100">
            Browse Shop
          </Link>
          {isAuthenticated ? (
            <>
              <Link to="/cart" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded-md text-gray-700 hover:bg-gray-100">
                Cart ({totalItems})
              </Link>
              <Link to="/orders" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded-md text-gray-700 hover:bg-gray-100">
                Orders &amp; Account
              </Link>
              {isAdmin && (
                <Link to="/admin" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded-md text-gray-900 bg-gray-100 font-semibold">
                  Admin Dashboard
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 py-2 px-3 rounded-md text-left text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded-md text-gray-700 hover:bg-gray-100">
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="py-2 px-3 mt-1 rounded-md text-center bg-gray-900 text-white hover:bg-black"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
