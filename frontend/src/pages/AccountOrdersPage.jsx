import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { API_URL, formatPrice, getAuthHeaders, getImageUrl } from '../utils/api';

const STATUS_BADGE = {
  pending: 'bg-gray-100 text-gray-800 border-gray-200',
  processing: 'bg-blue-50 text-blue-700 border-blue-200',
  shipped: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const AccountOrdersPage = ({ defaultTab = 'orders' }) => {
  const { user, refreshUser, isAdmin } = useAuth();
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
  }, [fetchOrders]);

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

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 flex-grow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Account &amp; Orders</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Signed in as <span className="font-medium text-gray-800">{user?.username}</span>
              {isAdmin && (
                <span className="ml-2 px-2 py-0.5 text-[11px] font-semibold bg-gray-900 text-white rounded">
                  Admin
                </span>
              )}
            </p>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <Link
                to="/admin"
                className="px-4 py-2 text-sm font-semibold bg-gray-900 text-white rounded-md hover:bg-black"
              >
                Open Admin Dashboard
              </Link>
            )}
            <Link
              to="/home"
              className="px-4 py-2 text-sm font-medium border border-gray-300 bg-white text-gray-800 rounded-md hover:bg-gray-50"
            >
              Browse Shop
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6 flex gap-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'border-gray-900 text-gray-900 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Order History ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-3 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'border-gray-900 text-gray-900 font-semibold'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            Account Details
          </button>
        </div>

        {activeTab === 'orders' ? (
          loadingOrders ? (
            <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-sm text-gray-500">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
              <h2 className="text-lg font-semibold text-gray-900">No orders yet</h2>
              <p className="text-sm text-gray-500 mt-1">Once you complete a purchase, your orders will appear here.</p>
              <Link
                to="/home"
                className="inline-block mt-5 px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black"
              >
                Start Shopping
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => {
                const canCancel = order.status === 'pending' || order.status === 'processing';
                const badgeClass = STATUS_BADGE[order.status] || STATUS_BADGE.pending;
                return (
                  <div key={order.id} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                    <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div className="flex flex-wrap items-center gap-6">
                        <div>
                          <p className="text-xs text-gray-500 uppercase">Order #</p>
                          <p className="font-mono font-semibold text-gray-900">{order.order_number}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 uppercase">Placed</p>
                          <p className="text-gray-800">{new Date(order.created_at).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 uppercase">Total</p>
                          <p className="font-bold text-gray-900">{formatPrice(order.total_amount)}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`px-2.5 py-1 rounded text-xs font-semibold border capitalize ${badgeClass}`}>
                          {order.status}
                        </span>
                        {canCancel && (
                          <button
                            type="button"
                            disabled={cancellingId === order.id}
                            onClick={() => handleCancelOrder(order)}
                            className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-6 divide-y divide-gray-100">
                      {(order.items || []).map((item) => {
                        const imgSrc = getImageUrl(item.product_image);
                        return (
                          <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 bg-white border border-gray-200 rounded shrink-0 flex items-center justify-center overflow-hidden">
                                {imgSrc ? (
                                  <img src={imgSrc} alt={item.product_name} className="w-full h-full object-contain p-1" />
                                ) : (
                                  <span className="text-[10px] text-gray-400">Item</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                {item.product ? (
                                  <Link to={`/products/${item.product}`} className="text-sm font-medium text-gray-900 hover:underline truncate block">
                                    {item.product_name}
                                  </Link>
                                ) : (
                                  <p className="text-sm font-medium text-gray-900 truncate">{item.product_name}</p>
                                )}
                                <p className="text-xs text-gray-500">
                                  Qty: {item.quantity} &times; {formatPrice(item.unit_price)}
                                </p>
                              </div>
                            </div>
                            <span className="text-sm font-semibold text-gray-900 shrink-0">
                              {formatPrice(item.subtotal)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg p-6 max-w-xl">
            <h2 className="text-base font-bold text-gray-900 mb-4">Profile Information</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Username</label>
                <input
                  type="text"
                  disabled
                  value={user?.username || ''}
                  className="w-full px-3 py-2 text-sm bg-gray-100 border border-gray-200 rounded-md text-gray-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">First Name</label>
                  <input
                    type="text"
                    value={profileForm.first_name}
                    onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Last Name</label>
                  <input
                    type="text"
                    value={profileForm.last_name}
                    onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-900"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black disabled:opacity-50 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default AccountOrdersPage;
