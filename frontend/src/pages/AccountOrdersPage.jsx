import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AddressManager from '../components/AddressManager';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { API_URL, formatPrice, getAuthHeaders, getImageUrl, getStockMeta } from '../utils/api';

const STATUS_BADGE = {
  pending: 'bg-slate-100 text-slate-800 border-slate-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  shipped: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const DELIVERY_LABELS = {
  unassigned: 'Packing at Hub',
  assigned: 'Rider Assigned',
  picked_up: 'Picked Up',
  on_the_way: 'On the Way',
  delivered: 'Delivered',
  failed: 'Delivery Failed',
};

const AccountOrdersPage = ({ defaultTab = 'orders' }) => {
  const { user, refreshUser, isAdmin, isDeliveryPerson } = useAuth();
  const { addToCart } = useCart();
  const { wishlistItems, toggleWishlist, refreshWishlist } = useWishlist();

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
      });
    }
  }, [user]);

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await axios.get(`${API_URL}/api/payment/orders/`, {
        headers: getAuthHeaders(),
      });
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load order history.');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    refreshWishlist();
  }, [fetchOrders, refreshWishlist]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await axios.patch(`${API_URL}/api/auth/profile/`, profileForm, {
        headers: getAuthHeaders(),
      });
      await refreshUser();
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCancelOrder = async (order) => {
    if (!window.confirm(`Cancel order ${order.order_number}? Stock will be restored automatically.`)) {
      return;
    }
    setCancellingId(order.id);
    try {
      await axios.post(
        `${API_URL}/api/payment/orders/${order.id}/cancel/`,
        {},
        { headers: getAuthHeaders() }
      );
      toast.success(`Order ${order.order_number} cancelled.`);
      await fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleMoveToCart = async (product) => {
    const res = await addToCart(product.id, 1);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(`${product.name} added to cart`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Account Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
            <div className="p-4 bg-blue-800 text-white">
              <p className="text-xs text-blue-200 uppercase font-semibold">Customer Account</p>
              <p className="text-base font-extrabold truncate mt-0.5">{user?.username}</p>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {isAdmin && (
                  <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-orange-500 text-white rounded">
                    Admin Staff
                  </span>
                )}
                {isDeliveryPerson && (
                  <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-600 text-white rounded">
                    Delivery Partner
                  </span>
                )}
              </div>
            </div>

            <nav className="p-2 space-y-1 text-sm font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`w-full text-left px-3 py-2.5 rounded transition-colors cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Order History ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('addresses')}
                className={`w-full text-left px-3 py-2.5 rounded transition-colors cursor-pointer ${
                  activeTab === 'addresses'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Saved Addresses
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wishlist')}
                className={`w-full text-left px-3 py-2.5 rounded transition-colors cursor-pointer ${
                  activeTab === 'wishlist'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Saved Wishlist ({wishlistItems.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`w-full text-left px-3 py-2.5 rounded transition-colors cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Account Details
              </button>
              {isDeliveryPerson && (
                <Link
                  to="/delivery"
                  className="block px-3 py-2.5 rounded text-emerald-700 bg-emerald-50 hover:bg-emerald-100 mt-2"
                >
                  Open Delivery Portal &rarr;
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  className="block px-3 py-2.5 rounded text-orange-700 bg-orange-50 hover:bg-orange-100 mt-2"
                >
                  Open Admin Dashboard &rarr;
                </Link>
              )}
            </nav>
          </aside>

          {/* Right Main Content */}
          <div className="lg:col-span-9 min-w-0">
            {activeTab === 'orders' && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-extrabold text-slate-900">My Orders &amp; Tracking</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Follow live delivery rider progress on OpenStreetMap or cancel eligible orders
                    </p>
                  </div>
                  <Link
                    to="/home"
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold rounded"
                  >
                    Shop More
                  </Link>
                </div>

                {loadingOrders ? (
                  <div className="bg-white border border-slate-200 rounded-md p-8 text-center text-sm text-slate-500">
                    Loading your orders...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-md p-12 text-center shadow-xs">
                    <h2 className="text-lg font-bold text-slate-900">No orders yet</h2>
                    <p className="text-sm text-slate-500 mt-1">Once you complete a purchase, your orders will appear here.</p>
                    <Link
                      to="/home"
                      className="inline-block mt-5 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded"
                    >
                      Start Shopping
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => {
                    const canCancel =
                      (order.status === 'pending' || order.status === 'processing') &&
                      !['picked_up', 'on_the_way', 'delivered'].includes(order.delivery_status);
                    const badgeClass = STATUS_BADGE[order.status] || STATUS_BADGE.pending;
                    return (
                      <div key={order.id} className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-sm">
                          <div className="flex flex-wrap items-center gap-6">
                            <div>
                              <p className="text-[11px] text-slate-500 uppercase font-semibold">Order #</p>
                              <p className="font-mono font-bold text-slate-900">{order.order_number}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 uppercase font-semibold">Placed</p>
                              <p className="text-slate-800">{new Date(order.created_at).toLocaleDateString()}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 uppercase font-semibold">Total</p>
                              <p className="font-extrabold text-slate-900">{formatPrice(order.total_amount)}</p>
                            </div>
                            <div>
                              <p className="text-[11px] text-slate-500 uppercase font-semibold">Delivery Stage</p>
                              <p className="text-xs font-bold text-blue-700">
                                {DELIVERY_LABELS[order.delivery_status] || order.delivery_status}
                                {order.eta?.label && order.status !== 'cancelled' && order.status !== 'delivered'
                                  ? ` • ${order.eta.label}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className={`px-2.5 py-1 rounded text-xs font-bold border capitalize ${badgeClass}`}>
                              {order.status}
                            </span>
                            <Link
                              to={`/orders/${order.id}/track`}
                              className="px-3 py-1.5 text-xs font-bold bg-blue-700 hover:bg-blue-800 text-white rounded transition-colors"
                            >
                              Track Order
                            </Link>
                            {canCancel && (
                              <button
                                type="button"
                                disabled={cancellingId === order.id}
                                onClick={() => handleCancelOrder(order)}
                                className="px-3 py-1.5 text-xs font-bold text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                              >
                                {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                              </button>
                            )}
                          </div>
                        </div>

                        {(order.delivery_person_detail || order.shipping_address) && (
                          <div className="px-6 py-2.5 bg-blue-50/40 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <span className="truncate">
                              <strong className="text-slate-800">Address:</strong> {order.shipping_address || 'Saved destination'}
                            </span>
                            {order.delivery_person_detail && (
                              <span className="font-semibold text-emerald-800">
                                Rider: {order.delivery_person_detail.full_name} ({order.delivery_person_detail.vehicle_type})
                              </span>
                            )}
                          </div>
                        )}

                        <div className="p-6 divide-y divide-slate-100">
                          {(order.items || []).map((item) => {
                            const imgSrc = getImageUrl(item.product_image);
                            return (
                              <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-12 h-12 bg-white border border-slate-200 rounded shrink-0 flex items-center justify-center overflow-hidden">
                                    {imgSrc ? (
                                      <img src={imgSrc} alt={item.product_name} className="w-full h-full object-contain p-1" />
                                    ) : (
                                      <span className="text-[10px] text-slate-400">Item</span>
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    {item.product ? (
                                      <Link
                                        to={`/products/${item.product}`}
                                        className="text-sm font-semibold text-slate-900 hover:text-blue-700 truncate block"
                                      >
                                        {item.product_name}
                                      </Link>
                                    ) : (
                                      <p className="text-sm font-semibold text-slate-900 truncate">{item.product_name}</p>
                                    )}
                                    <p className="text-xs text-slate-500">
                                      Qty: {item.quantity} &times; {formatPrice(item.unit_price)}
                                    </p>
                                  </div>
                                </div>
                                <span className="text-sm font-bold text-slate-900 shrink-0">
                                  {formatPrice(item.subtotal)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'addresses' && (
              <div className="bg-white border border-slate-200 rounded-md p-6 shadow-xs">
                <AddressManager />
              </div>
            )}

            {activeTab === 'wishlist' && (
              <div className="bg-white border border-slate-200 rounded-md p-6 shadow-xs">
                <div className="pb-4 mb-5 border-b border-slate-200 flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-extrabold text-slate-900">Saved Wishlist</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Products saved for later purchase</p>
                  </div>
                  <Link to="/home" className="text-xs font-bold text-blue-700 hover:underline">
                    Browse Catalog &rarr;
                  </Link>
                </div>

                {wishlistItems.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-base font-bold text-slate-900">Your wishlist is empty</p>
                    <p className="text-sm text-slate-500 mt-1">Tap the heart icon on any product to save it here.</p>
                    <Link
                      to="/home"
                      className="inline-block mt-4 px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-bold rounded"
                    >
                      Explore Products
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-4">
                    {wishlistItems.map((entry) => {
                      const prod = entry.product;
                      const imgSrc = getImageUrl(prod.image);
                      const stockMeta = getStockMeta(prod);
                      const outOfStock = stockMeta.available <= 0;
                      return (
                        <div key={entry.id} className="border border-slate-200 rounded-md p-4 flex flex-col">
                          <Link
                            to={`/products/${prod.id}`}
                            className="aspect-[4/3] bg-white border border-slate-100 rounded mb-3 flex items-center justify-center overflow-hidden"
                          >
                            {imgSrc ? (
                              <img src={imgSrc} alt={prod.name} className="w-full h-full object-contain p-2" />
                            ) : (
                              <span className="text-xs text-slate-400">No img</span>
                            )}
                          </Link>
                          <p className="text-[11px] font-bold uppercase text-blue-700">{prod.category?.name}</p>
                          <Link
                            to={`/products/${prod.id}`}
                            className="text-sm font-bold text-slate-900 hover:text-blue-700 line-clamp-2 mt-0.5"
                          >
                            {prod.name}
                          </Link>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-base font-extrabold text-slate-900">{formatPrice(prod.price)}</span>
                            <span className={`text-xs font-semibold ${stockMeta.textClass}`}>{stockMeta.label}</span>
                          </div>
                          <div className="mt-4 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleMoveToCart(prod)}
                              className="py-2 bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-bold rounded disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer"
                            >
                              {outOfStock ? 'Out of Stock' : 'Add to Cart'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(prod.id)}
                              className="py-2 border border-slate-300 text-slate-600 hover:text-red-600 text-xs font-semibold rounded cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="bg-white border border-slate-200 rounded-md p-6 shadow-xs max-w-xl">
                <h1 className="text-xl font-extrabold text-slate-900 pb-3 mb-5 border-b border-slate-200">
                  Account Profile
                </h1>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                    <input
                      type="text"
                      disabled
                      value={user?.username || ''}
                      className="w-full px-3 py-2 text-sm bg-slate-100 border border-slate-200 rounded text-slate-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">First Name</label>
                      <input
                        type="text"
                        value={profileForm.first_name}
                        onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Last Name</label>
                      <input
                        type="text"
                        value={profileForm.last_name}
                        onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded disabled:opacity-50 cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AccountOrdersPage;
