import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import LeafletMap from '../components/LeafletMap';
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

const VEHICLE_LABEL = {
  scooter: 'Scooter',
  bike: 'Motorbike',
  bicycle: 'Bicycle / E-Bike',
  ev: 'EV Van',
  van: 'Delivery Van',
};

const DRIVER_BADGE = {
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  assigned: 'bg-blue-50 text-blue-700 border-blue-200',
  on_delivery: 'bg-orange-50 text-orange-800 border-orange-200',
  inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

const EMPTY_PRODUCT_FORM = {
  name: '',
  description: '',
  price: '',
  original_price: '',
  stocks: '10',
  low_stock_threshold: '5',
  category: 'Snacks & Chips',
  sku: '',
  is_featured: false,
  image: null,
};

const EMPTY_DRIVER_FORM = {
  full_name: '',
  phone: '',
  email: '',
  username: '',
  password: '',
  vehicle_type: 'scooter',
  vehicle_number: '',
  is_active: true,
};

const AdminDashboard = () => {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [inventory, setInventory] = useState({ summary: {}, products: [], recent_movements: [] });
  const [orders, setOrders] = useState([]);
  const [deliveryPersonnel, setDeliveryPersonnel] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [invSearch, setInvSearch] = useState('');
  const [invStatus, setInvStatus] = useState('all');
  const [invSort, setInvSort] = useState('stock_asc');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [driverFilter, setDriverFilter] = useState('all');
  const [selectedTrackingOrderId, setSelectedTrackingOrderId] = useState(null);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);

  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const [driverForm, setDriverForm] = useState(EMPTY_DRIVER_FORM);
  const [savingDriver, setSavingDriver] = useState(false);

  const [assignModalOrder, setAssignModalOrder] = useState(null);
  const [assignDriverId, setAssignDriverId] = useState('');
  const [assigningDriver, setAssigningDriver] = useState(false);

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
      const [dashRes, invRes, ordRes, drvRes, catRes, custRes] = await Promise.all([
        axios.get(`${API_URL}/api/payment/admin/dashboard/`, { headers: getAuthHeaders() }),
        axios.get(`${API_URL}/api/products/admin/inventory/`, {
          params: { search: invSearch, status: invStatus, sort: invSort },
          headers: getAuthHeaders(),
        }),
        axios.get(`${API_URL}/api/payment/admin/orders/`, {
          params: { status: orderStatusFilter },
          headers: getAuthHeaders(),
        }),
        axios.get(`${API_URL}/api/payment/admin/delivery-personnel/`, { headers: getAuthHeaders() }),
        axios.get(`${API_URL}/api/products/admin/categories/`, { headers: getAuthHeaders() }),
        axios.get(`${API_URL}/api/payment/admin/customers/`, { headers: getAuthHeaders() }),
      ]);
      setDashboard(dashRes.data);
      setInventory(invRes.data);
      setOrders(Array.isArray(ordRes.data) ? ordRes.data : []);
      setDeliveryPersonnel(Array.isArray(drvRes.data) ? drvRes.data : []);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      setCustomers(Array.isArray(custRes.data) ? custRes.data : []);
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

  const openCreateDriver = () => {
    setEditingDriver(null);
    setDriverForm(EMPTY_DRIVER_FORM);
    setDriverModalOpen(true);
  };

  const openEditDriver = (drv) => {
    setEditingDriver(drv);
    setDriverForm({
      full_name: drv.full_name || '',
      phone: drv.phone || '',
      email: drv.email || '',
      username: drv.username || '',
      password: '',
      vehicle_type: drv.vehicle_type || 'scooter',
      vehicle_number: drv.vehicle_number || '',
      is_active: Boolean(drv.is_active),
    });
    setDriverModalOpen(true);
  };

  const handleDriverSubmit = async (e) => {
    e.preventDefault();
    setSavingDriver(true);
    try {
      if (editingDriver) {
        const payload = {
          full_name: driverForm.full_name,
          phone: driverForm.phone,
          email: driverForm.email,
          vehicle_type: driverForm.vehicle_type,
          vehicle_number: driverForm.vehicle_number,
          is_active: driverForm.is_active,
        };
        if (driverForm.password.trim()) payload.password = driverForm.password.trim();
        await axios.patch(`${API_URL}/api/payment/admin/delivery-personnel/${editingDriver.id}/`, payload, {
          headers: getAuthHeaders(),
        });
        toast.success('Delivery partner updated.');
      } else {
        await axios.post(`${API_URL}/api/payment/admin/delivery-personnel/`, driverForm, {
          headers: getAuthHeaders(),
        });
        toast.success('Delivery partner added.');
      }
      setDriverModalOpen(false);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not save delivery partner.');
    } finally {
      setSavingDriver(false);
    }
  };

  const handleToggleDriverActive = async (drv) => {
    try {
      await axios.patch(
        `${API_URL}/api/payment/admin/delivery-personnel/${drv.id}/`,
        { is_active: !drv.is_active },
        { headers: getAuthHeaders() }
      );
      toast.success(`${drv.full_name} marked ${!drv.is_active ? 'active' : 'inactive'}.`);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not toggle status.');
    }
  };

  const openAssignModal = (ord) => {
    setAssignModalOrder(ord);
    setAssignDriverId(ord.delivery_person_detail?.id ? String(ord.delivery_person_detail.id) : '');
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignModalOrder || !assignDriverId) return;
    setAssigningDriver(true);
    try {
      await axios.post(
        `${API_URL}/api/payment/admin/orders/${assignModalOrder.id}/assign-delivery/`,
        { delivery_person_id: Number(assignDriverId) },
        { headers: getAuthHeaders() }
      );
      toast.success(`Delivery partner assigned to ${assignModalOrder.order_number}`);
      setAssignModalOrder(null);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to assign delivery person.');
    } finally {
      setAssigningDriver(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setSavingCategory(true);
    try {
      await axios.post(
        `${API_URL}/api/products/admin/categories/`,
        { name: newCategoryName.trim() },
        { headers: getAuthHeaders() }
      );
      toast.success('Category added.');
      setNewCategoryName('');
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not add category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleToggleCategoryActive = async (cat) => {
    try {
      await axios.patch(
        `${API_URL}/api/products/admin/categories/${cat.id}/`,
        { is_active: !cat.is_active },
        { headers: getAuthHeaders() }
      );
      toast.success(`Updated ${cat.name}`);
      await loadAllAdminData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update category.');
    }
  };

  const stats = dashboard?.stats || {};
  const invSum = inventory?.summary || {};
  const statusDist = dashboard?.order_status_distribution || [];
  const maxDistCount = Math.max(1, ...statusDist.map((s) => s.count));
  const totalInvProducts = Math.max(1, invSum.total_products || 0);
  const activeDeliveries = dashboard?.active_deliveries || [];
  const selectedTrackOrder =
    activeDeliveries.find((o) => o.id === selectedTrackingOrderId) || activeDeliveries[0] || null;
  const visibleDrivers =
    driverFilter === 'all'
      ? deliveryPersonnel
      : deliveryPersonnel.filter((d) => d.availability_status === driverFilter);

  const navItems = [
    { id: 'overview', label: 'Dashboard Overview' },
    { id: 'orders', label: 'Orders & Dispatch' },
    { id: 'delivery', label: 'Delivery Management' },
    { id: 'tracking', label: 'Live Delivery Tracking' },
    { id: 'inventory', label: 'Inventory & Stock' },
    { id: 'products', label: 'Catalog Products' },
    { id: 'categories', label: 'Aisles & Categories' },
    { id: 'customers', label: 'Customers' },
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
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                      <div className="bg-white border border-slate-200 border-l-4 border-l-blue-700 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Total Revenue</p>
                        <p className="text-xl font-extrabold text-slate-900 mt-1">
                          {formatPrice(stats.total_revenue || 0)}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-slate-700 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Total Orders</p>
                        <p className="text-xl font-extrabold text-slate-900 mt-1">{stats.total_orders ?? 0}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Pending: {stats.pending_orders ?? 0} &bull; Prep: {stats.processing_orders ?? 0}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-orange-500 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Out for Delivery</p>
                        <p className="text-xl font-extrabold text-slate-900 mt-1">
                          {stats.out_for_delivery_orders ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Completed: {stats.completed_orders ?? 0}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-600 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-slate-500">Delivery Fleet</p>
                        <p className="text-xl font-extrabold text-emerald-700 mt-1">
                          {stats.available_delivery_personnel ?? 0}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            / {stats.total_delivery_personnel ?? 0} avail
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Customers: {stats.total_customers ?? 0}
                        </p>
                      </div>
                      <div className="bg-white border border-amber-200 border-l-4 border-l-amber-500 rounded-md p-4 shadow-xs">
                        <p className="text-xs font-semibold text-amber-700">Stock Alerts</p>
                        <p className="text-xl font-extrabold text-amber-800 mt-1">
                          {stats.low_stock_count ?? 0}{' '}
                          <span className="text-xs font-bold text-red-700">
                            ({stats.out_of_stock_count ?? 0} out)
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Active SKUs: {stats.total_products ?? 0}
                        </p>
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
                              <th className="px-4 py-3">Order #</th>
                              <th className="px-4 py-3">Customer &amp; Address</th>
                              <th className="px-4 py-3">Items</th>
                              <th className="px-4 py-3">Total</th>
                              <th className="px-4 py-3">Delivery Rider</th>
                              <th className="px-4 py-3">Order Status</th>
                              <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {orders.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                                  No matching orders found.
                                </td>
                              </tr>
                            ) : (
                              orders.map((ord) => (
                                <tr key={ord.id}>
                                  <td className="px-4 py-3">
                                    <p className="font-mono font-bold text-blue-700">{ord.order_number}</p>
                                    <p className="text-[11px] text-slate-400">
                                      {new Date(ord.created_at).toLocaleDateString()}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 max-w-[220px]">
                                    <p className="font-semibold text-slate-900">{ord.customer_username}</p>
                                    <p className="text-xs text-slate-500 truncate">
                                      {ord.shipping_address || ord.customer_email}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-xs text-slate-600 max-w-[180px]">
                                    {(ord.items || []).map((i) => `${i.product_name} x${i.quantity}`).join(', ')}
                                  </td>
                                  <td className="px-4 py-3 font-bold whitespace-nowrap">
                                    {formatPrice(ord.total_amount)}
                                  </td>
                                  <td className="px-4 py-3">
                                    {ord.delivery_person_detail ? (
                                      <div>
                                        <p className="text-xs font-bold text-slate-900">
                                          {ord.delivery_person_detail.full_name}
                                        </p>
                                        <span className="text-[11px] font-semibold text-emerald-700 capitalize">
                                          {ord.delivery_status.replace('_', ' ')}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-xs text-slate-400">Unassigned</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-3">
                                    <select
                                      value={ord.status}
                                      disabled={ord.status === 'cancelled'}
                                      onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white disabled:bg-slate-100"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="processing">Processing</option>
                                      <option value="shipped">Shipped</option>
                                      <option value="delivered">Delivered</option>
                                      <option value="cancelled">Cancelled (Restore Stock)</option>
                                    </select>
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                                    {ord.status !== 'cancelled' && ord.status !== 'delivered' && (
                                      <button
                                        type="button"
                                        onClick={() => openAssignModal(ord)}
                                        className="px-2.5 py-1 text-xs font-bold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
                                      >
                                        {ord.delivery_person_detail ? 'Reassign' : 'Assign Rider'}
                                      </button>
                                    )}
                                    <Link
                                      to={`/orders/${ord.id}/track`}
                                      className="px-2.5 py-1 text-xs font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 rounded"
                                    >
                                      Map
                                    </Link>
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

                {/* ══════════ DELIVERY MANAGEMENT TAB ══════════ */}
                {tab === 'delivery' && (
                  <div className="space-y-4">
                    <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-800 mr-2">Fleet Filter:</span>
                        {['all', 'available', 'assigned', 'on_delivery', 'inactive'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setDriverFilter(st)}
                            className={`px-3 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                              driverFilter === st
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={openCreateDriver}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        + Add Delivery Person
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3">Rider</th>
                              <th className="px-5 py-3">Contact</th>
                              <th className="px-5 py-3">Vehicle</th>
                              <th className="px-5 py-3">Availability</th>
                              <th className="px-5 py-3">Active Orders</th>
                              <th className="px-5 py-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {visibleDrivers.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                                  No delivery personnel found for this filter.
                                </td>
                              </tr>
                            ) : (
                              visibleDrivers.map((d) => (
                                <tr key={d.id}>
                                  <td className="px-5 py-3">
                                    <p className="font-bold text-slate-900">{d.full_name}</p>
                                    <p className="text-xs text-slate-400 font-mono">@{d.username}</p>
                                  </td>
                                  <td className="px-5 py-3 text-xs text-slate-700">
                                    <p>{d.phone}</p>
                                    <p className="text-slate-400">{d.email}</p>
                                  </td>
                                  <td className="px-5 py-3 text-xs">
                                    <p className="font-semibold text-slate-800">{VEHICLE_LABEL[d.vehicle_type] || d.vehicle_type}</p>
                                    <p className="text-slate-400 font-mono">{d.vehicle_number || '—'}</p>
                                  </td>
                                  <td className="px-5 py-3">
                                    <span
                                      className={`px-2 py-0.5 text-xs font-bold border rounded capitalize ${
                                        DRIVER_BADGE[d.availability_status] || DRIVER_BADGE.inactive
                                      }`}
                                    >
                                      {d.availability_status.replace('_', ' ')}
                                    </span>
                                  </td>
                                  <td className="px-5 py-3 font-bold">{d.active_orders_count ?? 0}</td>
                                  <td className="px-5 py-3 text-right space-x-2 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => openEditDriver(d)}
                                      className="px-2.5 py-1 text-xs font-bold border border-blue-700 text-blue-700 rounded hover:bg-blue-50 cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleDriverActive(d)}
                                      className={`px-2.5 py-1 text-xs font-bold border rounded cursor-pointer ${
                                        d.is_active
                                          ? 'border-red-200 text-red-700 hover:bg-red-50'
                                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                      }`}
                                    >
                                      {d.is_active ? 'Deactivate' : 'Activate'}
                                    </button>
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

                {/* ══════════ LIVE DELIVERY TRACKING TAB ══════════ */}
                {tab === 'tracking' && (
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                    <div className="xl:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                        <h2 className="text-sm font-extrabold text-slate-900">
                          Active Dispatches ({activeDeliveries.length})
                        </h2>
                      </div>
                      {activeDeliveries.length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-500">
                          No orders currently out for delivery. Assign a rider under Orders &amp; Dispatch.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {activeDeliveries.map((ord) => {
                            const active = selectedTrackOrder?.id === ord.id;
                            return (
                              <button
                                key={ord.id}
                                type="button"
                                onClick={() => setSelectedTrackingOrderId(ord.id)}
                                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                                  active ? 'bg-blue-50' : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-xs font-extrabold text-blue-700">
                                    {ord.order_number}
                                  </span>
                                  <span className="text-[11px] font-bold capitalize text-orange-700">
                                    {ord.delivery_status.replace('_', ' ')}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-900 mt-1">
                                  Rider: {ord.delivery_person_detail?.full_name || 'Unassigned'}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {ord.shipping_address}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="xl:col-span-7 bg-white border border-slate-200 rounded-md p-4 shadow-xs space-y-3">
                      {selectedTrackOrder ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-extrabold text-slate-900">
                                Live Pin View • {selectedTrackOrder.order_number}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {selectedTrackOrder.eta?.label} &bull; {selectedTrackOrder.eta?.note}
                              </p>
                            </div>
                            <Link
                              to={`/orders/${selectedTrackOrder.id}/track`}
                              className="px-3 py-1.5 bg-blue-700 text-white text-xs font-bold rounded"
                            >
                              Full Tracking View &rarr;
                            </Link>
                          </div>
                          <LeafletMap
                            heightClass="h-80"
                            center={[
                              selectedTrackOrder.delivery_lat || dashboard?.store_hub?.lat || 27.7172,
                              selectedTrackOrder.delivery_lng || dashboard?.store_hub?.lng || 85.324,
                            ]}
                            storeHub={
                              dashboard?.store_hub
                                ? {
                                    lat: dashboard.store_hub.lat,
                                    lng: dashboard.store_hub.lng,
                                    label: dashboard.store_hub.name,
                                  }
                                : null
                            }
                            destination={
                              selectedTrackOrder.delivery_lat != null
                                ? {
                                    lat: selectedTrackOrder.delivery_lat,
                                    lng: selectedTrackOrder.delivery_lng,
                                    label: selectedTrackOrder.customer_username,
                                  }
                                : null
                            }
                            driverPosition={
                              selectedTrackOrder.delivery_person_detail?.current_lat != null
                                ? {
                                    lat: selectedTrackOrder.delivery_person_detail.current_lat,
                                    lng: selectedTrackOrder.delivery_person_detail.current_lng,
                                    label: selectedTrackOrder.delivery_person_detail.full_name,
                                  }
                                : null
                            }
                          />
                        </>
                      ) : (
                        <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                          Select an active delivery to view live map pins.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ══════════ CATEGORIES TAB ══════════ */}
                {tab === 'categories' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={handleCreateCategory}
                      className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center gap-3 shadow-xs"
                    >
                      <input
                        type="text"
                        required
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Add new quick-commerce aisle (e.g. Bakery & Dairy)..."
                        className="flex-1 min-w-[220px] px-3 py-2 text-sm border border-slate-300 rounded"
                      />
                      <button
                        type="submit"
                        disabled={savingCategory}
                        className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded cursor-pointer"
                      >
                        {savingCategory ? 'Adding...' : '+ Add Category'}
                      </button>
                      <span className="text-[11px] text-slate-500">
                        Obsolete fashion/footwear categories are automatically blocked.
                      </span>
                    </form>

                    <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3">Aisle Name</th>
                            <th className="px-5 py-3">Slug</th>
                            <th className="px-5 py-3">Active Products</th>
                            <th className="px-5 py-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {categories.map((cat) => (
                            <tr key={cat.id}>
                              <td className="px-5 py-3 font-bold text-slate-900">{cat.name}</td>
                              <td className="px-5 py-3 text-xs font-mono text-slate-500">{cat.slug || '—'}</td>
                              <td className="px-5 py-3 font-semibold">{cat.product_count ?? 0}</td>
                              <td className="px-5 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleToggleCategoryActive(cat)}
                                  className={`px-3 py-1 text-xs font-bold rounded border cursor-pointer ${
                                    cat.is_active
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                      : 'bg-slate-100 border-slate-200 text-slate-500'
                                  }`}
                                >
                                  {cat.is_active ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ══════════ CUSTOMERS TAB ══════════ */}
                {tab === 'customers' && (
                  <div className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs">
                    <div className="px-5 py-4 border-b border-slate-200">
                      <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                        Registered Customers ({customers.length})
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3">Customer</th>
                            <th className="px-5 py-3">Email</th>
                            <th className="px-5 py-3">Saved Addresses</th>
                            <th className="px-5 py-3">Orders</th>
                            <th className="px-5 py-3">Total Spent</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {customers.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                                No customer accounts found.
                              </td>
                            </tr>
                          ) : (
                            customers.map((c) => (
                              <tr key={c.id}>
                                <td className="px-5 py-3">
                                  <p className="font-bold text-slate-900">{c.full_name}</p>
                                  <p className="text-xs text-slate-400 font-mono">@{c.username}</p>
                                </td>
                                <td className="px-5 py-3 text-xs text-slate-600">{c.email || '—'}</td>
                                <td className="px-5 py-3 font-semibold">{c.address_count}</td>
                                <td className="px-5 py-3 font-semibold">{c.order_count}</td>
                                <td className="px-5 py-3 font-bold">{formatPrice(c.total_spent)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Aisle / Category</label>
                  <select
                    required
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                    {!categories.some((c) => c.name === productForm.category) && productForm.category && (
                      <option value={productForm.category}>{productForm.category}</option>
                    )}
                  </select>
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

      {/* Delivery Person Create / Edit Modal */}
      {driverModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-md max-w-md w-full p-6 my-8 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              {editingDriver ? `Edit Rider: ${editingDriver.full_name}` : 'Add Delivery Person'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Riders sign in using their username &amp; password at /login and get routed to /delivery.
            </p>

            <form onSubmit={handleDriverSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={driverForm.full_name}
                  onChange={(e) => setDriverForm({ ...driverForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
                  <input
                    type="text"
                    required
                    value={driverForm.phone}
                    onChange={(e) => setDriverForm({ ...driverForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={driverForm.email}
                    onChange={(e) => setDriverForm({ ...driverForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              {!editingDriver && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Login Username *</label>
                  <input
                    type="text"
                    required
                    value={driverForm.username}
                    onChange={(e) => setDriverForm({ ...driverForm, username: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingDriver ? 'Reset Password (optional)' : 'Login Password *'}
                </label>
                <input
                  type="password"
                  required={!editingDriver}
                  value={driverForm.password}
                  onChange={(e) => setDriverForm({ ...driverForm, password: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Type</label>
                  <select
                    value={driverForm.vehicle_type}
                    onChange={(e) => setDriverForm({ ...driverForm, vehicle_type: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                  >
                    <option value="scooter">Scooter</option>
                    <option value="bike">Motorbike</option>
                    <option value="bicycle">Bicycle / E-Bike</option>
                    <option value="ev">EV Van</option>
                    <option value="van">Delivery Van</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Reg. #</label>
                  <input
                    type="text"
                    value={driverForm.vehicle_number}
                    onChange={(e) => setDriverForm({ ...driverForm, vehicle_number: e.target.value })}
                    placeholder="BA-12-PA-1234"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={driverForm.is_active}
                  onChange={(e) => setDriverForm({ ...driverForm, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Active account</span>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setDriverModalOpen(false)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDriver}
                  className="px-4 py-2 text-sm font-bold bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {savingDriver ? 'Saving...' : editingDriver ? 'Save Rider' : 'Create Rider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Delivery Person Modal */}
      {assignModalOrder && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-md max-w-md w-full p-6 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Assign Delivery Partner • {assignModalOrder.order_number}
            </h3>
            <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
              <p>
                <strong>Customer:</strong> {assignModalOrder.customer_username}
              </p>
              <p>
                <strong>Destination:</strong> {assignModalOrder.shipping_address || 'See order details'}
              </p>
              <p>
                <strong>Total:</strong> {formatPrice(assignModalOrder.total_amount)}
              </p>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Available Delivery Partner
                </label>
                <select
                  required
                  value={assignDriverId}
                  onChange={(e) => setAssignDriverId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white"
                >
                  <option value="">-- Choose a rider --</option>
                  {deliveryPersonnel.map((d) => {
                    const isCurrent = assignModalOrder.delivery_person_detail?.id === d.id;
                    const eligible = d.is_active && (d.availability_status === 'available' || isCurrent);
                    return (
                      <option key={d.id} value={d.id} disabled={!eligible}>
                        {d.full_name} ({d.vehicle_type}) — {d.availability_status.replace('_', ' ')}
                        {!d.is_active ? ' [Inactive]' : ''}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Only active, available riders can accept new assignments.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOrder(null)}
                  className="px-4 py-2 text-sm border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigningDriver || !assignDriverId}
                  className="px-4 py-2 text-sm font-bold bg-blue-700 text-white rounded hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                >
                  {assigningDriver ? 'Assigning...' : 'Confirm Assignment'}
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
