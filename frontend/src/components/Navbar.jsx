import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { API_URL } from '../utils/api';

const Navbar = ({ searchTerm, onSearchChange, onOpenCart }) => {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { getTotalItems } = useCart();
  const { wishlistItems } = useWishlist();
  const [localSearch, setLocalSearch] = useState(searchTerm || '');
  const [searchCat, setSearchCat] = useState('All');
  const [categories, setCategories] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const totalItems = getTotalItems();
  const wishlistCount = wishlistItems.length;
  const controlled = typeof onSearchChange === 'function';
  const currentQuery = controlled ? (searchTerm ?? '') : localSearch;

  useEffect(() => {
    let active = true;
    axios
      .get(`${API_URL}/api/products/categories/`)
      .then((res) => {
        if (active && Array.isArray(res.data)) {
          setCategories(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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
    const params = new URLSearchParams();
    if (q) params.set('search', q);
    if (searchCat && searchCat !== 'All') params.set('category', searchCat);
    const qs = params.toString();
    navigate(qs ? `/home?${qs}` : '/home');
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
    <header className="sticky top-0 z-40 shadow-sm">
      {/* A. Promotional Top Strip */}
      <div className="bg-slate-900 text-slate-200 text-[11px] sm:text-xs py-1.5 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <p className="truncate font-medium">
            Free delivery on all Xitei orders &bull; Verified live stock accuracy &bull; Stripe-secured checkout
          </p>
          <div className="hidden sm:flex items-center gap-4 shrink-0 text-slate-300">
            <Link to="/home" className="hover:text-amber-400 transition-colors">
              Shop Catalog
            </Link>
            {isAuthenticated && (
              <Link to="/orders" className="hover:text-amber-400 transition-colors">
                Track Orders
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* B. Main Marketplace Navigation Bar */}
      <div className="bg-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="h-9 w-9 rounded bg-amber-400 text-slate-900 flex items-center justify-center font-extrabold text-lg shadow-xs">
              X
            </div>
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-white">Xitei</span>
              <span className="hidden sm:block text-[10px] font-medium uppercase tracking-widest text-blue-100">
                Marketplace
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-2xl">
            <div className="flex w-full bg-white rounded-md overflow-hidden shadow-xs border border-blue-800/30 focus-within:ring-2 focus-within:ring-amber-400">
              <select
                value={searchCat}
                onChange={(e) => setSearchCat(e.target.value)}
                aria-label="Search category"
                className="bg-slate-100 text-slate-700 text-xs font-medium px-3 border-r border-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="All">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={currentQuery}
                onChange={handleSearchInput}
                placeholder="Search for shoes, fashion, snacks, stationery and more..."
                aria-label="Search products"
                className="flex-1 px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="px-4 bg-amber-400 hover:bg-amber-500 text-slate-900 font-semibold text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="hidden lg:inline">Search</span>
              </button>
            </div>
          </form>

          {/* Right Shortcuts */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isAuthenticated ? (
              <>
                <Link
                  to="/account"
                  className="hidden md:flex flex-col px-2.5 py-1 rounded hover:bg-blue-800/80 transition-colors leading-tight"
                >
                  <span className="text-[10px] text-blue-100">Hello, {user?.username}</span>
                  <span className="text-xs font-bold text-white">Account &amp; Orders</span>
                </Link>

                <Link
                  to="/wishlist"
                  className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded hover:bg-blue-800/80 transition-colors text-xs font-semibold"
                  aria-label="Wishlist"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                    />
                  </svg>
                  <span className="hidden xl:inline">Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold bg-orange-500 text-white rounded-full">
                      {wishlistCount}
                    </span>
                  )}
                </Link>

                <button
                  type="button"
                  onClick={handleCartClick}
                  className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded bg-blue-800/70 hover:bg-blue-900 transition-colors text-xs sm:text-sm font-bold cursor-pointer"
                  aria-label="Open cart"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                    />
                  </svg>
                  <span className="hidden sm:inline">Cart</span>
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-[11px] font-extrabold bg-amber-400 text-slate-900 rounded-full">
                    {totalItems}
                  </span>
                </button>

                {isAdmin && (
                  <Link
                    to="/admin"
                    className="hidden lg:inline-flex items-center px-3 py-1.5 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded transition-colors"
                  >
                    Admin
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden md:inline-flex px-2.5 py-1.5 text-xs font-medium text-blue-100 hover:text-white hover:bg-blue-800 rounded transition-colors cursor-pointer"
                >
                  Sign out
                </button>
              </>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-1.5 text-sm font-semibold bg-white text-blue-800 hover:bg-blue-50 rounded transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 text-sm font-semibold bg-amber-400 hover:bg-amber-500 text-slate-900 rounded transition-colors"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              className="md:hidden p-2 text-white hover:bg-blue-800 rounded"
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

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-3">
          <form onSubmit={handleSearchSubmit} className="flex w-full bg-white rounded-md overflow-hidden">
            <input
              type="text"
              value={currentQuery}
              onChange={handleSearchInput}
              placeholder="Search products, categories..."
              className="flex-1 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 bg-amber-400 text-slate-900 font-semibold text-xs"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* C. Sub-Navigation Category Bar */}
      <nav className="hidden md:block bg-blue-900 text-blue-50 border-t border-blue-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-1 overflow-x-auto text-xs font-medium whitespace-nowrap">
          <Link
            to="/home"
            className={`px-3 py-1 rounded transition-colors ${
              location.pathname === '/home' || location.pathname === '/products'
                ? 'bg-blue-800 text-white font-semibold'
                : 'hover:bg-blue-800/70'
            }`}
          >
            All Products
          </Link>
          <Link to="/home?sort=featured" className="px-3 py-1 rounded hover:bg-blue-800/70 transition-colors">
            Featured
          </Link>
          <Link to="/home?sort=newest" className="px-3 py-1 rounded hover:bg-blue-800/70 transition-colors">
            New Arrivals
          </Link>
          <Link to="/home?sort=popular" className="px-3 py-1 rounded hover:bg-blue-800/70 transition-colors">
            Best Sellers
          </Link>
          <span className="text-blue-400/50 px-1">|</span>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/home?category=${encodeURIComponent(cat.name)}`}
              className="px-3 py-1 rounded hover:bg-blue-800/70 transition-colors"
            >
              {cat.name}
            </Link>
          ))}
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex flex-col gap-1 text-sm font-medium text-slate-800">
          <Link to="/home" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded hover:bg-slate-100">
            Browse All Products
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/home?category=${encodeURIComponent(cat.name)}`}
              onClick={() => setMobileOpen(false)}
              className="py-1.5 px-3 rounded text-slate-600 hover:bg-slate-100 text-xs"
            >
              {cat.name}
            </Link>
          ))}
          <div className="border-t border-slate-100 my-1" />
          {isAuthenticated ? (
            <>
              <Link to="/cart" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded hover:bg-slate-100">
                Cart ({totalItems})
              </Link>
              <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded hover:bg-slate-100">
                Wishlist ({wishlistCount})
              </Link>
              <Link to="/orders" onClick={() => setMobileOpen(false)} className="py-2 px-3 rounded hover:bg-slate-100">
                Orders &amp; Account
              </Link>
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="py-2 px-3 rounded bg-orange-50 text-orange-700 font-semibold"
                >
                  Admin Dashboard
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 py-2 px-3 rounded text-left text-red-600 hover:bg-red-50"
              >
                Sign out
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-center rounded border border-blue-700 text-blue-700 font-semibold"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="py-2 text-center rounded bg-amber-400 text-slate-900 font-semibold"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
