import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { API_URL, formatPrice, getAuthHeaders, getImageUrl } from '../utils/api';

const STOCK_BADGE = {
  in_stock: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  low_stock: 'bg-amber-50 text-amber-800 border-amber-200',
  out_of_stock: 'bg-red-50 text-red-700 border-red-200',
};

const STOCK_LABEL = {
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
};

const EMPTY_PRODUCT_FORM = {
  name: '',
  description: '',
  price: '',
  original_price: '',
  stocks: '10',
  low_stock_threshold: '5',
  category: '',
  sku: '',
  is_featured: false,
  image: null,
};

const AdminDashboard = () => {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [inventory, setInventory] = useState({ summary: {}, products: [], recent_movements: [] });
  const [orders, setOrders] = useState([]);

  const [invSearch, setInvSearch] = useState('');
  const [invStatus, setInvStatus] = useState('all');
  const [invSort, setInvSort] = useState('stock_asc');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [stockMode, setStockMode] = useState('add');
  const [stockQty, setStockQty] = useState('1');
  const [stockThreshold, setStockThreshold] = useState('5');
  const [stockNote, setStockNote] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, invRes, ordRes] = await Promise.all([
        axios.get(`${API_URL}/api/payment/admin/dashboard/`, { headers: getAuthHeaders() }),
        axios.get(`${API_URL}/api/products/admin/inventory/`, {
          params: { search: invSearch, status: invStatus, sort: invSort },
          headers: getAuthHeaders(),
        }),
        axios.get(`${API_URL}/api/payment/admin/orders/`, {
          params: { status: orderStatusFilter },
          headers: getAuthHeaders(),
        }),
      ]);
      setDashboard(dashRes.data);
      setInventory(invRes.data);
      setOrders(Array.isArray(ordRes.data) ? ordRes.data : []);
    } catch (err) {
      toast.error(err.response?.data?.detail || err.response?.data?.error || 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [invSearch, invStatus, invSort, orderStatusFilter]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const openStockModal = (product, defaultMode = 'add') => {
    setStockModalProduct(product);
    setStockMode(defaultMode);
    setStockQty(defaultMode === 'set' ? String(product.stocks) : '1');
    setStockThreshold(String(product.low_stock_threshold ?? 5));
    setStockNote('');
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    setSavingStock(true);
    try {
      await axios.post(
        `${API_URL}/api/products/${stockModalProduct.id}/stock/`,
        {
          mode: stockMode,
          quantity: parseInt(stockQty, 10),
          low_stock_threshold: parseInt(stockThreshold, 10),
          note: stockNote,
        },
        { headers: getAuthHeaders() }
      );
      toast.success(`Stock updated for ${stockModalProduct.name}`);
      setStockModalProduct(null);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to adjust stock.');
    } finally {
      setSavingStock(false);
    }
  };

  const handleQuickAdjust = async (product, mode, quantity) => {
    try {
      await axios.post(
        `${API_URL}/api/products/${product.id}/stock/`,
        { mode, quantity, note: `Quick ${mode} (${quantity})` },
        { headers: getAuthHeaders() }
      );
      toast.success(`Updated stock for ${product.name}`);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Stock update failed.');
    }
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductModalOpen(true);
  };

  const openEditProduct = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      original_price: product.original_price ? String(product.original_price) : '',
      stocks: String(product.stocks ?? 0),
      low_stock_threshold: String(product.low_stock_threshold ?? 5),
      category: product.category?.name || '',
      sku: product.sku || '',
      is_featured: Boolean(product.is_featured),
      image: null,
    });
    setProductModalOpen(true);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      const fd = new FormData();
      fd.append('name', productForm.name);
      fd.append('description', productForm.description);
      fd.append('price', productForm.price);
      fd.append('original_price', productForm.original_price || '');
      fd.append('stocks', productForm.stocks);
      fd.append('low_stock_threshold', productForm.low_stock_threshold);
      fd.append('category', productForm.category);
      fd.append('sku', productForm.sku);
      fd.append('is_featured', productForm.is_featured ? 'true' : 'false');
      if (productForm.image) {
        fd.append('image', productForm.image);
      }

      if (editingProduct) {
        await axios.patch(`${API_URL}/api/products/${editingProduct.id}/update/`, fd, {
          headers: { ...getAuthHeaders(), 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Product updated.');
      } else {
        await axios.post(`${API_URL}/api/products/create/`, fd, {
          headers: { ...getAuthHeaders(), 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Product created.');
      }
      setProductModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" permanently?`)) return;
    try {
      await axios.delete(`${API_URL}/api/products/${product.id}/delete/`, {
        headers: getAuthHeaders(),
      });
      toast.success('Product deleted.');
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Delete failed.');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await axios.patch(
        `${API_URL}/api/payment/admin/orders/${orderId}/status/`,
        { status: nextStatus },
        { headers: getAuthHeaders() }
      );
      toast.success(
        nextStatus === 'cancelled'
          ? 'Order cancelled and stock restored.'
          : `Order status updated to ${nextStatus}.`
      );
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update order status.');
    }
  };

  const stats = dashboard?.stats || {};
  const invSum = inventory?.summary || {};
  const statusDist = dashboard?.order_status_distribution || [];
  const maxDistCount = Math.max(1, ...statusDist.map((s) => s.count));
  const totalInvProducts = Math.max(1, invSum.total_products || 0);

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview' },
    { id: 'inventory', label: 'Inventory & Stock' },
    { id: 'products', label: 'Catalog Products' },
    { id: 'orders', label: 'Customer Orders' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Business Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs lg:sticky lg:top-28">
            <div className="p-4 bg-slate-900 text-white">
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Xitei Business
              </span>
              <h1 className="text-lg font-extrabold mt-0.5">Admin Operations</h1>
            </div>

            <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto whitespace-nowrap text-sm font-semibold">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-2.5 rounded text-left transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="hidden lg:block p-4 border-t border-slate-200 space-y-2.5">
              <button
                type="button"
                onClick={openCreateProduct}
                className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded transition-colors cursor-pointer"
              >
                + Add New Product
              </button>
              <Link
                to="/home"
                className="block w-full py-2 text-center border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold rounded"
              >
                View Live Storefront
              </Link>
            </div>
          </aside>

          {/* Right Workspace */}
          <div className="lg:col-span-9 min-w-0 space-y-5">
            {/* Top Mobile Action Header */}
            <div className="lg:hidden bg-white border border-slate-200 rounded-md p-4 flex items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-900">
                {navItems.find((n) => n.id === tab)?.label}
              </span>
              <button
                type="button"
                onClick={openCreateProduct}
                className="px-3.5 py-2 bg-orange-500 text-white text-xs font-bold rounded cursor-pointer"
              >
                + Add Product
              </button>
            </div>

            {loading && !dashboard ? (
              <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-500">
                Loading real-time store metrics...
              </div>
            ) : (
              <>
                {/* ══════════ OVERVIEW ══════════ */}
                {tab === 'overview' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div className="bg-white border border-slate-200 border-l-4 border-l-blue-700 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Total Revenue</p>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">
                          {formatPrice(stats.total_revenue || 0)}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-600 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Total Orders</p>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total_orders ?? 0}</p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-indigo-600 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Catalog Products</p>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total_products ?? 0}</p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-slate-700 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Customers</p>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total_customers ?? 0}</p>
                      </div>
                      <div className="bg-white border border-amber-200 border-l-4 border-l-amber-500 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-amber-700">Low Stock Items</p>
                        <p className="text-2xl font-extrabold text-amber-800 mt-1">{stats.low_stock_count ?? 0}</p>
                      </div>
                      <div className="bg-white border border-red-200 border-l-4 border-l-red-600 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-red-700">Out of Stock</p>
                        <p className="text-2xl font-extrabold text-red-700 mt-1">{stats.out_of_stock_count ?? 0}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                      {/* Order Status Distribution Chart */}
                      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 mb-4">
                          Order Status Distribution
                        </h2>
                        <div className="space-y-3">
                          {statusDist.map((row) => (
                            <div key={row.status}>
                              <div className="flex justify-between text-xs mb-1">
                                <span className="font-semibold text-slate-700">{row.label}</span>
                                <span className="font-bold text-slate-900">{row.count}</span>
                              </div>
                              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-700 rounded-full transition-all"
                                  style={{ width: `${(row.count / maxDistCount) * 100}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Inventory Health Chart */}
                      <div className="xl:col-span-6 bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                            Inventory Health
                          </h2>
                          <button
                            type="button"
                            onClick={() => setTab('inventory')}
                            className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                          >
                            Manage Stock &rarr;
                          </button>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold text-emerald-700">Healthy In Stock</span>
                              <span className="font-bold">{invSum.in_stock_count ?? 0}</span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-emerald-600 rounded-full"
                                style={{ width: `${((invSum.in_stock_count || 0) / totalInvProducts) * 100}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold text-amber-700">Low Stock Alert</span>
                              <span className="font-bold">{invSum.low_stock_count ?? 0}</span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-amber-500 rounded-full"
                                style={{ width: `${((invSum.low_stock_count || 0) / totalInvProducts) * 100}%` }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold text-red-700">Out of Stock</span>
                              <span className="font-bold">{invSum.out_of_stock_count ?? 0}</span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-red-600 rounded-full"
                                style={{ width: `${((invSum.out_of_stock_count || 0) / totalInvProducts) * 100}%` }}
                              />
                            </div>
                          </div>
                          <p className="pt-2 text-xs text-slate-500">
                            Total warehouse units across all SKUs:{' '}
                            <strong className="text-slate-900">{invSum.total_units ?? 0}</strong>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Low & Out of Stock Quick Actions */}
                    <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 mb-3">
                        Stock Replenishment Alerts
                      </h2>
                      {[...(dashboard?.out_of_stock_products || []), ...(dashboard?.low_stock_products || [])].length ===
                      0 ? (
                        <p className="text-sm text-slate-500 py-4 text-center">
                          All products are adequately stocked above thresholds.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {[...(dashboard?.out_of_stock_products || []), ...(dashboard?.low_stock_products || [])].map(
                            (p) => (
                              <div key={p.id} className="py-2.5 flex items-center justify-between gap-4">
                                <div>
                                  <p className="text-sm font-bold text-slate-900">{p.name}</p>
                                  <p className="text-xs text-slate-500">
                                    SKU: {p.sku} &bull; Threshold: {p.low_stock_threshold}
                                  </p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-xs font-bold border ${
                                      STOCK_BADGE[p.stock_status]
                                    }`}
                                  >
                                    {p.stocks} left ({STOCK_LABEL[p.stock_status]})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => openStockModal(p, 'add')}
                                    className="px-3 py-1 text-xs font-bold bg-blue-700 text-white rounded hover:bg-blue-800 cursor-pointer"
                                  >
                                    Restock
                                  </button>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {/* Recent Transactions Table */}
                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                          Recent Transactions
                        </h2>
                        <button
                          type="button"
                          onClick={() => setTab('orders')}
                          className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                        >
                          All Orders &rarr;
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3">Order #</th>
                              <th className="px-5 py-3">Customer</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3">Amount</th>
                              <th className="px-5 py-3">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(dashboard?.recent_orders || []).length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                                  No orders placed yet.
                                </td>
                              </tr>
                            ) : (
                              dashboard.recent_orders.map((ord) => (
                                <tr key={ord.id}>
                                  <td className="px-5 py-3 font-mono font-bold text-blue-700">{ord.order_number}</td>
                                  <td className="px-5 py-3 font-medium">{ord.customer_username}</td>
                                  <td className="px-5 py-3 capitalize">{ord.status}</td>
                                  <td className="px-5 py-3 font-bold">{formatPrice(ord.total_amount)}</td>
                                  <td className="px-5 py-3 text-slate-500">
                                    {new Date(ord.created_at).toLocaleDateString()}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ══════════ INVENTORY TAB ══════════ */}
                {tab === 'inventory' && (
                  <div className="space-y-5">
                    <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center gap-3 shadow-xs">
                      <input
                        type="text"
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                        placeholder="Search by product name, SKU, or category..."
                        className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                      <select
                        value={invStatus}
                        onChange={(e) => setInvStatus(e.target.value)}
                        className="px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                      >
                        <option value="all">All Stock Statuses</option>
                        <option value="in_stock">In Stock</option>
                        <option value="low_stock">Low Stock</option>
                        <option value="out_of_stock">Out of Stock</option>
                      </select>
                      <select
                        value={invSort}
                        onChange={(e) => setInvSort(e.target.value)}
                        className="px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                      >
                        <option value="stock_asc">Stock: Low to High</option>
                        <option value="stock_desc">Stock: High to Low</option>
                        <option value="updated">Recently Updated</option>
                      </select>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3">Product</th>
                              <th className="px-5 py-3">SKU</th>
                              <th className="px-5 py-3">Price</th>
                              <th className="px-5 py-3">Stock</th>
                              <th className="px-5 py-3">Threshold</th>
                              <th className="px-5 py-3">Status</th>
                              <th className="px-5 py-3">Updated</th>
                              <th className="px-5 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(inventory.products || []).map((p) => (
                              <tr key={p.id}>
                                <td className="px-5 py-3 font-semibold text-slate-900">{p.name}</td>
                                <td className="px-5 py-3 font-mono text-xs text-slate-500">{p.sku}</td>
                                <td className="px-5 py-3">{formatPrice(p.price)}</td>
                                <td className="px-5 py-3 font-extrabold">{p.stocks}</td>
                                <td className="px-5 py-3 text-slate-500">{p.low_stock_threshold}</td>
                                <td className="px-5 py-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-xs font-bold border ${
                                      STOCK_BADGE[p.stock_status]
                                    }`}
                                  >
                                    {STOCK_LABEL[p.stock_status]}
                                  </span>
                                </td>
                                <td className="px-5 py-3 text-xs text-slate-500">
                                  {new Date(p.updated_at).toLocaleString()}
                                </td>
                                <td className="px-5 py-3 text-right space-x-1.5 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleQuickAdjust(p, 'reduce', 1)}
                                    disabled={p.stocks <= 0}
                                    className="px-2 py-1 text-xs font-bold border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                  >
                                    -1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleQuickAdjust(p, 'add', 1)}
                                    className="px-2 py-1 text-xs font-bold border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                                  >
                                    +1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStockModal(p, 'set')}
                                    className="px-2.5 py-1 text-xs font-bold bg-blue-700 text-white rounded hover:bg-blue-800 cursor-pointer"
                                  >
                                    Adjust
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Stock Movement Ledger */}
                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="px-5 py-4 border-b border-slate-200">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                          Stock Movement History
                        </h2>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3">Product</th>
                              <th className="px-5 py-3">Change</th>
                              <th className="px-5 py-3">Before &rarr; After</th>
                              <th className="px-5 py-3">Reason</th>
                              <th className="px-5 py-3">Note</th>
                              <th className="px-5 py-3">By</th>
                              <th className="px-5 py-3">When</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(inventory.recent_movements || []).length === 0 ? (
                              <tr>
                                <td colSpan={7} className="px-5 py-6 text-center text-slate-500">
                                  No stock movements recorded yet.
                                </td>
                              </tr>
                            ) : (
                              inventory.recent_movements.map((mv) => (
                                <tr key={mv.id}>
                                  <td className="px-5 py-3 font-semibold text-slate-900">{mv.product_name}</td>
                                  <td
                                    className={`px-5 py-3 font-bold ${
                                      mv.change >= 0 ? 'text-emerald-700' : 'text-red-600'
                                    }`}
                                  >
                                    {mv.change >= 0 ? `+${mv.change}` : mv.change}
                                  </td>
                                  <td className="px-5 py-3 text-slate-600">
                                    {mv.previous_stock} &rarr; {mv.new_stock}
                                  </td>
                                  <td className="px-5 py-3 capitalize text-xs">{mv.reason.replace('_', ' ')}</td>
                                  <td className="px-5 py-3 text-xs text-slate-500">{mv.note || '—'}</td>
                                  <td className="px-5 py-3 text-xs text-slate-600">{mv.created_by_username || 'System'}</td>
                                  <td className="px-5 py-3 text-xs text-slate-500">
                                    {new Date(mv.created_at).toLocaleString()}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ══════════ PRODUCTS TAB ══════════ */}
                {tab === 'products' && (
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                        Catalog Products ({(inventory.products || []).length})
                      </h2>
                      <button
                        type="button"
                        onClick={openCreateProduct}
                        className="px-3.5 py-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        + Add Product
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3">Product</th>
                            <th className="px-5 py-3">Category</th>
                            <th className="px-5 py-3">Price</th>
                            <th className="px-5 py-3">Stock</th>
                            <th className="px-5 py-3">Featured</th>
                            <th className="px-5 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(inventory.products || []).map((p) => {
                            const imgSrc = getImageUrl(p.image);
                            return (
                              <tr key={p.id}>
                                <td className="px-5 py-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white border border-slate-200 rounded shrink-0 flex items-center justify-center overflow-hidden">
                                      {imgSrc ? (
                                        <img src={imgSrc} alt={p.name} className="w-full h-full object-contain p-1" />
                                      ) : (
                                        <span className="text-[10px] text-slate-400">Img</span>
                                      )}
                                    </div>
                                    <div>
                                      <p className="font-bold text-slate-900">{p.name}</p>
                                      <p className="text-xs text-slate-400 font-mono">{p.sku}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-5 py-3 text-slate-600">{p.category?.name}</td>
                                <td className="px-5 py-3 font-bold">{formatPrice(p.price)}</td>
                                <td className="px-5 py-3 font-semibold">{p.stocks}</td>
                                <td className="px-5 py-3">{p.is_featured ? 'Yes' : 'No'}</td>
                                <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => openEditProduct(p)}
                                    className="px-3 py-1 text-xs font-bold border border-blue-700 text-blue-700 rounded hover:bg-blue-50 cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p)}
                                    className="px-3 py-1 text-xs font-bold text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                                  >
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ══════════ ORDERS TAB ══════════ */}
                {tab === 'orders' && (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-md p-4 flex items-center justify-between shadow-xs">
                      <span className="text-sm font-bold text-slate-800">Filter Orders</span>
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value)}
                        className="px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                      >
                        <option value="all">All Orders</option>
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3">Order #</th>
                              <th className="px-5 py-3">Customer</th>
                              <th className="px-5 py-3">Items</th>
                              <th className="px-5 py-3">Total</th>
                              <th className="px-5 py-3">Date</th>
                              <th className="px-5 py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {orders.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                                  No matching orders found.
                                </td>
                              </tr>
                            ) : (
                              orders.map((ord) => (
                                <tr key={ord.id}>
                                  <td className="px-5 py-3 font-mono font-bold text-blue-700">{ord.order_number}</td>
                                  <td className="px-5 py-3">
                                    <p className="font-semibold text-slate-900">{ord.customer_username}</p>
                                    <p className="text-xs text-slate-500">{ord.customer_email}</p>
                                  </td>
                                  <td className="px-5 py-3 text-xs text-slate-600">
                                    {(ord.items || []).map((i) => `${i.product_name} x${i.quantity}`).join(', ')}
                                  </td>
                                  <td className="px-5 py-3 font-bold">{formatPrice(ord.total_amount)}</td>
                                  <td className="px-5 py-3 text-xs text-slate-500">
                                    {new Date(ord.created_at).toLocaleString()}
                                  </td>
                                  <td className="px-5 py-3">
                                    <select
                                      value={ord.status}
                                      disabled={ord.status === 'cancelled'}
                                      onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                                      className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white disabled:bg-slate-100"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="processing">Processing</option>
                                      <option value="shipped">Shipped</option>
                                      <option value="delivered">Delivered</option>
                                      <option value="cancelled">Cancelled (Restore Stock)</option>
                                    </select>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-md max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">Adjust Stock: {stockModalProduct.name}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Current stock: {stockModalProduct.stocks} &bull; SKU: {stockModalProduct.sku}
            </p>

            <form onSubmit={handleStockSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Operation</label>
                <select
                  value={stockMode}
                  onChange={(e) => setStockMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                >
                  <option value="add">Add Stock (+)</option>
                  <option value="reduce">Reduce Stock (-)</option>
                  <option value="set">Set Exact Stock (=)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Low-Stock Threshold</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={stockThreshold}
                    onChange={(e) => setStockThreshold(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={stockNote}
                  onChange={(e) => setStockNote(e.target.value)}
                  placeholder="e.g. Supplier restock, audit count"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStock}
                  className="px-4 py-2 text-sm font-bold bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                >
                  {savingStock ? 'Saving...' : 'Update Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Create / Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-md max-w-lg w-full p-6 my-8 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Product'}
            </h3>

            <form onSubmit={handleProductSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    placeholder="Snacks, Shoes, Fashion..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">SKU (optional)</label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    placeholder="Auto-generated if empty"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Original MRP ($ optional)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={productForm.original_price}
                    onChange={(e) => setProductForm({ ...productForm, original_price: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stocks}
                    onChange={(e) => setProductForm({ ...productForm, stocks: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Low-Stock Threshold</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.low_stock_threshold}
                    onChange={(e) => setProductForm({ ...productForm, low_stock_threshold: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProductForm({ ...productForm, image: e.target.files?.[0] || null })}
                  className="w-full text-xs text-slate-600"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={productForm.is_featured}
                  onChange={(e) => setProductForm({ ...productForm, is_featured: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>Feature on homepage</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-4 py-2 text-sm font-bold bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default AdminDashboard;
