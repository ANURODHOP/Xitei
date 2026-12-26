import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const MobileBottomNav = () => {
  const { isAuthenticated, isAdmin, isDeliveryPerson } = useAuth();
  const { getTotalItems, getTotalPrice } = useCart();
  const location = useLocation();

  const totalItems = getTotalItems();
  const totalPrice = getTotalPrice();

  const path = location.pathname;
  const search = location.search;

  const isHome = path === '/';
  const isOffers = (path === '/home' || path === '/products') && search.includes('discounted=true');
  const isAisles = (path === '/home' || path === '/products') && !isOffers;
  const isCart = path === '/cart';
  const isAccount = ['/account', '/orders', '/wishlist', '/addresses', '/login', '/register', '/delivery', '/admin'].some(
    (p) => path.startsWith(p)
  );

  const hideFloatingCart =
    totalItems <= 0 ||
    ['/cart', '/checkout', '/admin', '/delivery', '/login', '/register', '/otp'].some((p) =>
      path.startsWith(p)
    );

  const accountTo = !isAuthenticated
    ? '/login'
    : isDeliveryPerson
    ? '/delivery'
    : isAdmin
    ? '/admin'
    : '/account';
  const accountLabel = !isAuthenticated
    ? 'Sign In'
    : isDeliveryPerson
    ? 'Rider'
    : isAdmin
    ? 'Admin'
    : 'Account';

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none">
      {/* Zepto-style floating View Cart strip */}
      {!hideFloatingCart && (
        <div className="px-3 pb-2 pointer-events-auto">
          <Link
            to="/cart"
            className="flex items-center justify-between gap-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white rounded-xl px-4 py-2.5 shadow-lg transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded-lg bg-white/20 text-xs font-extrabold">
                {totalItems}
              </span>
              <div className="leading-tight min-w-0">
                <span className="block text-[11px] font-medium text-emerald-100">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'} in bag
                </span>
                <span className="block text-sm font-extrabold">${totalPrice}</span>
              </div>
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1 shrink-0">
              View Cart
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </Link>
        </div>
      )}

      {/* Compact Flipkart / Zepto 5-tab Bottom Bar */}
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-auto bg-white/98 backdrop-blur border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-14">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              isHome ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <svg className="h-5 w-5" fill={isHome ? 'currentColor' : 'none'} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5l9-7.5 9 7.5V20a1 1 0 01-1 1h-5.5v-6.5h-5V21H4a1 1 0 01-1-1v-9.5z" />
            </svg>
            <span>Home</span>
          </Link>

          <Link
            to="/home"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              isAisles ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h4a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm10 0a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h4a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zm10 0a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
            <span>Aisles</span>
          </Link>

          <Link
            to="/home?discounted=true"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              isOffers ? 'text-orange-600' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M17 17h.01M7 17L17 7M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Offers</span>
          </Link>

          <Link
            to="/cart"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              isCart ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="relative">
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.3 2.3a1 1 0 00.7 1.7H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
              </svg>
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-orange-600 text-white text-[9px] font-extrabold flex items-center justify-center leading-none">
                  {totalItems}
                </span>
              )}
            </div>
            <span>Cart</span>
          </Link>

          <Link
            to={accountTo}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              isAccount ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.118a7.5 7.5 0 0115 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.5-1.632z" />
            </svg>
            <span>{accountLabel}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
};

export default MobileBottomNav;
