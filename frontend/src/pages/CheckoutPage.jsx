import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import StripePayment from '../components/StripePayment';
import AddressManager from '../components/AddressManager';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useAddresses } from '../context/AddressContext';
import { formatPrice, getImageUrl, getStockMeta } from '../utils/api';

const CheckoutPage = () => {
  const { user } = useAuth();
  const { cart, loading, refreshCart, getTotalPrice, hasStockIssues } = useCart();
  const { selectedAddress, addresses } = useAddresses();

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
    if (selectedAddress) {
      setShipping((prev) => ({
        ...prev,
        name: selectedAddress.full_name || prev.name || user?.username || '',
        email: prev.email || user?.email || '',
        phone: selectedAddress.phone || prev.phone || '',
        address: [
          selectedAddress.house_number,
          selectedAddress.street,
          selectedAddress.area,
        ]
          .filter(Boolean)
          .join(', '),
        city: selectedAddress.city || '',
        postal_code: selectedAddress.postal_code || '',
        country: prev.country || 'Nepal',
      }));
    } else if (user) {
      setShipping((prev) => ({
        ...prev,
        name: prev.name || [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [selectedAddress, user]);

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
              Payment succeeded, inventory has been locked, and our local hub is preparing your pack.
            </p>
            <div className="mt-4 inline-block px-4 py-1.5 bg-blue-50 border border-blue-200 rounded text-sm font-mono font-bold text-blue-800">
              Order #{completedOrder.order_number}
            </div>
            {completedOrder.eta?.label && (
              <p className="text-xs font-semibold text-emerald-700 mt-2">
                {completedOrder.eta.label} &bull; {completedOrder.eta.note}
              </p>
            )}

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
              {completedOrder.id && (
                <Link
                  to={`/orders/${completedOrder.id}/track`}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded"
                >
                  Track Live Order Map
                </Link>
              )}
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
            <h1 className="text-2xl font-extrabold text-slate-900">Express Checkout</h1>
            <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="font-bold text-blue-700">1. Pin Delivery Address</span>
              <span>&rarr;</span>
              <span className="font-bold text-blue-700">2. Stripe Payment</span>
              <span>&rarr;</span>
              <span>3. Live Tracking</span>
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
              Browse Aisles
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              {/* Step 1: Saved Addresses & Map Selector */}
              <section className="bg-white border border-slate-200 rounded-md p-6 shadow-xs space-y-5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <h2 className="text-base font-extrabold text-slate-900">Delivery Address &amp; Map Pin</h2>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Est. 20–30 min dispatch</span>
                </div>

                <AddressManager selectable />

                {addresses.length === 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <p className="text-xs font-bold text-slate-700 uppercase">
                      Or enter quick shipping details directly:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={shipping.name}
                        onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                        placeholder="Recipient Full Name"
                        className="px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                      <input
                        type="tel"
                        value={shipping.phone}
                        onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                        placeholder="Phone Number"
                        className="px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                      <input
                        type="text"
                        value={shipping.address}
                        onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                        placeholder="House No, Street, Area"
                        className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                      <input
                        type="text"
                        value={shipping.city}
                        onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                        placeholder="City"
                        className="px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                      <input
                        type="text"
                        value={shipping.postal_code}
                        onChange={(e) => setShipping({ ...shipping, postal_code: e.target.value })}
                        placeholder="Postal Code"
                        className="px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* Step 2: Stripe Payment */}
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
                    addressId={selectedAddress?.id || null}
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

              {selectedAddress && (
                <div className="mt-3 p-3 rounded bg-blue-50 border border-blue-100 text-xs">
                  <p className="font-bold text-blue-900">
                    Delivering to {selectedAddress.label}: {selectedAddress.full_name}
                  </p>
                  <p className="text-blue-800 mt-0.5">
                    {selectedAddress.house_number}, {selectedAddress.street}, {selectedAddress.area},{' '}
                    {selectedAddress.city}
                  </p>
                </div>
              )}

              <ul className="divide-y divide-slate-100 max-h-96 overflow-y-auto mt-2">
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
                  <span>Express Local Dispatch</span>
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
