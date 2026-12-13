import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import StripePayment from '../components/StripePayment';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, getImageUrl, getStockMeta } from '../utils/api';

const CheckoutPage = () => {
  const { user } = useAuth();
  const { cart, loading, refreshCart, getTotalPrice, hasStockIssues } = useCart();

  const [shipping, setShipping] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postal_code: '',
    country: 'Nepal',
  });
  const [completedOrder, setCompletedOrder] = useState(null);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    if (user) {
      setShipping((prev) => ({
        ...prev,
        name: prev.name || [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const items = cart?.items || [];
  const stockIssues = hasStockIssues();

  if (completedOrder) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
        <Navbar />
        <main className="max-w-2xl mx-auto w-full px-4 py-10 flex-grow">
          <div className="bg-white border border-slate-200 rounded-md p-8 text-center shadow-xs">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-4">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Order Confirmed</h1>
            <p className="text-sm text-slate-600 mt-1">
              Thank you for shopping with Xitei. Payment succeeded and inventory has been updated.
            </p>
            <div className="mt-4 inline-block px-4 py-1.5 bg-blue-50 border border-blue-200 rounded text-sm font-mono font-bold text-blue-800">
              Order #{completedOrder.order_number}
            </div>

            <div className="mt-6 text-left border-t border-slate-200 pt-5 space-y-2 text-sm">
              {(completedOrder.items || []).map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span className="text-slate-700">
                    {it.product_name} &times; {it.quantity}
                  </span>
                  <span className="font-semibold text-slate-900">{formatPrice(it.subtotal)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-3 border-t border-slate-200 font-extrabold text-base">
                <span>Total Paid</span>
                <span>{formatPrice(completedOrder.total_amount)}</span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/orders"
                className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded"
              >
                View My Orders
              </Link>
              <Link
                to="/home"
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-bold rounded"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Secure Checkout</h1>
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="font-bold text-blue-700">1. Shipping Address</span>
              <span>&rarr;</span>
              <span className="font-bold text-blue-700">2. Card Payment</span>
              <span>&rarr;</span>
              <span>3. Confirmation</span>
            </div>
          </div>
          <Link to="/cart" className="text-sm font-bold text-blue-700 hover:underline">
            &larr; Back to Cart
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-sm text-slate-500">
            Validating cart &amp; stock...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-md p-12 text-center shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">Your cart is empty</h2>
            <p className="text-sm text-slate-500 mt-1">Add products before proceeding to checkout.</p>
            <Link
              to="/home"
              className="inline-block mt-5 px-6 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-bold rounded"
            >
              Browse Shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <section className="bg-white border border-slate-200 rounded-md p-6 shadow-xs">
                <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-200">
                  <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900">Delivery Address</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={shipping.name}
                      onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="Recipient name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={shipping.email}
                      onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="+977 98..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="Kathmandu"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
                    <input
                      type="text"
                      value={shipping.address}
                      onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="Street, apartment, landmark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Postal Code</label>
                    <input
                      type="text"
                      value={shipping.postal_code}
                      onChange={(e) => setShipping({ ...shipping, postal_code: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      placeholder="44600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                    <input
                      type="text"
                      value={shipping.country}
                      onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-md p-6 shadow-xs">
                <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-200">
                  <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900">Payment Method (Stripe)</h2>
                </div>
                {stockIssues ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                    One or more items in your cart exceed current stock.{' '}
                    <Link to="/cart" className="underline font-bold">
                      Return to cart
                    </Link>{' '}
                    to adjust quantities before paying.
                  </div>
                ) : (
                  <StripePayment
                    shipping={shipping}
                    onPaymentSuccess={(order) =>
                      setCompletedOrder(
                        order || { order_number: 'CONFIRMED', total_amount: getTotalPrice(), items: [] }
                      )
                    }
                  />
                )}
              </section>
            </div>

            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-6 sticky top-28 shadow-xs">
              <h2 className="text-base font-extrabold uppercase tracking-wider text-slate-800 pb-3 border-b border-slate-200">
                Order Summary
              </h2>
              <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {items.map((item) => {
                  const imgSrc = getImageUrl(item.product.image);
                  const stockMeta = getStockMeta(item.product);
                  const badStock = item.quantity > stockMeta.available || stockMeta.available <= 0;

                  return (
                    <li key={item.id} className="py-3.5 flex items-center gap-3">
                      <div className="w-14 h-14 bg-white border border-slate-200 rounded shrink-0 flex items-center justify-center overflow-hidden">
                        {imgSrc ? (
                          <img src={imgSrc} alt={item.product.name} className="w-full h-full object-contain p-1" />
                        ) : (
                          <span className="text-[10px] text-slate-400">No img</span>
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.product.name}</p>
                        <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                        {badStock && (
                          <p className="text-xs text-red-600 font-semibold">
                            Only {stockMeta.available} available
                          </p>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-900 shrink-0">
                        {formatPrice(Number(item.product.price) * item.quantity)}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 mt-2 border-t border-slate-200 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>${getTotalPrice()}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery</span>
                  <span className="text-emerald-700 font-bold">FREE</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-slate-900">
                  <span>Order Total</span>
                  <span>${getTotalPrice()}</span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CheckoutPage;
