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
      <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
        <Navbar />
        <main className="max-w-2xl mx-auto w-full px-4 py-12 flex-grow">
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mb-4">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Order Confirmed</h1>
            <p className="text-sm text-gray-600 mt-1">
              Thank you for shopping with Xitei. Your payment succeeded and inventory has been updated.
            </p>
            <div className="mt-4 inline-block px-4 py-1.5 bg-gray-100 rounded-md text-sm font-mono font-semibold text-gray-900">
              Order #{completedOrder.order_number}
            </div>

            <div className="mt-6 text-left border-t border-gray-100 pt-5 space-y-2 text-sm">
              {(completedOrder.items || []).map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span className="text-gray-700">
                    {it.product_name} &times; {it.quantity}
                  </span>
                  <span className="font-medium text-gray-900">{formatPrice(it.subtotal)}</span>
                </div>
              ))}
              <div className="flex justify-between pt-3 border-t border-gray-100 font-bold text-base">
                <span>Total Paid</span>
                <span>{formatPrice(completedOrder.total_amount)}</span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/orders"
                className="px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black"
              >
                View My Orders
              </Link>
              <Link
                to="/home"
                className="px-5 py-2.5 border border-gray-300 text-gray-800 text-sm font-semibold rounded-md hover:bg-gray-50"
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
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 flex-grow">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Checkout</h1>
            <p className="text-sm text-gray-500 mt-0.5">Complete shipping details and pay securely via Stripe</p>
          </div>
          <Link to="/cart" className="text-sm font-medium text-gray-700 hover:text-gray-900 underline">
            &larr; Back to Cart
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-sm text-gray-500">
            Validating cart &amp; stock...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">Your cart is empty</h2>
            <p className="text-sm text-gray-500 mt-1">Add products before proceeding to checkout.</p>
            <Link
              to="/home"
              className="inline-block mt-5 px-6 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black"
            >
              Browse Shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Shipping & Payment */}
            <div className="lg:col-span-7 space-y-6">
              <section className="bg-white border border-gray-200 rounded-lg p-6">
                <h2 className="text-base font-bold text-gray-900 mb-4">Shipping Information</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={shipping.name}
                      onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="Recipient name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={shipping.email}
                      onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={shipping.phone}
                      onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="+977 98..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">City</label>
                    <input
                      type="text"
                      value={shipping.city}
                      onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="Kathmandu"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Street Address</label>
                    <input
                      type="text"
                      value={shipping.address}
                      onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="Street, apartment, landmark"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Postal Code</label>
                    <input
                      type="text"
                      value={shipping.postal_code}
                      onChange={(e) => setShipping({ ...shipping, postal_code: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                      placeholder="44600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Country</label>
                    <input
                      type="text"
                      value={shipping.country}
                      onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-white border border-gray-200 rounded-lg p-6">
                <h2 className="text-base font-bold text-gray-900 mb-4">Payment Method</h2>
                {stockIssues ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
                    One or more items in your cart exceed current stock.{' '}
                    <Link to="/cart" className="underline font-semibold">
                      Return to cart
                    </Link>{' '}
                    to adjust quantities before paying.
                  </div>
                ) : (
                  <StripePayment
                    shipping={shipping}
                    onPaymentSuccess={(order) => setCompletedOrder(order || { order_number: 'CONFIRMED', total_amount: getTotalPrice(), items: [] })}
                  />
                )}
              </section>
            </div>

            {/* Right: Order Summary */}
            <aside className="lg:col-span-5 bg-white border border-gray-200 rounded-lg p-6 sticky top-24">
              <h2 className="text-base font-bold text-gray-900 pb-4 border-b border-gray-100">Order Summary</h2>
              <ul className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
                {items.map((item) => {
                  const imgSrc = getImageUrl(item.product.image);
                  const stockMeta = getStockMeta(item.product);
                  const badStock = item.quantity > stockMeta.available || stockMeta.available <= 0;

                  return (
                    <li key={item.id} className="py-3.5 flex items-center gap-3">
                      <div className="w-14 h-14 bg-white border border-gray-200 rounded shrink-0 flex items-center justify-center overflow-hidden">
                        {imgSrc ? (
                          <img src={imgSrc} alt={item.product.name} className="w-full h-full object-contain p-1" />
                        ) : (
                          <span className="text-[10px] text-gray-400">No img</span>
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{item.product.name}</p>
                        <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                        {badStock && (
                          <p className="text-xs text-red-600 font-medium">
                            Only {stockMeta.available} available
                          </p>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-gray-900 shrink-0">
                        {formatPrice(Number(item.product.price) * item.quantity)}
                      </p>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-4 mt-2 border-t border-gray-100 space-y-2 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span>${getTotalPrice()}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping</span>
                  <span className="text-emerald-700 font-medium">Free</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-gray-100 text-base font-bold text-gray-900">
                  <span>Total</span>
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
