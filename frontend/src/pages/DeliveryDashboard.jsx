import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import LeafletMap from '../components/LeafletMap';
import { API_URL, formatPrice, getAuthHeaders } from '../utils/api';

const DELIVERY_STATUS_STYLE = {
  assigned: 'bg-blue-50 text-blue-800 border-blue-200',
  picked_up: 'bg-amber-50 text-amber-800 border-amber-200',
  on_the_way: 'bg-orange-50 text-orange-800 border-orange-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
};

const DeliveryDashboard = () => {
  const [profile, setProfile] = useState(null);
  const [storeHub, setStoreHub] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [failureNotes, setFailureNotes] = useState({});

  const [sharingGPS, setSharingGPS] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('GPS idle — enable live sharing while delivering.');
  const watchIdRef = useRef(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/api/payment/delivery/dashboard/`, {
        headers: getAuthHeaders(),
      });
      setProfile(res.data.profile || res.data.delivery_person || null);
      setStoreHub(res.data.store_hub || null);
      setOrders(Array.isArray(res.data.orders) ? res.data.orders : []);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not load assigned deliveries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const sendCoordinates = useCallback(async (lat, lng) => {
    try {
      await axios.post(
        `${API_URL}/api/payment/delivery/location/`,
        { latitude: lat, longitude: lng },
        { headers: getAuthHeaders() }
      );
      setGpsStatus(`Live GPS sent: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      setProfile((prev) => (prev ? { ...prev, current_lat: lat, current_lng: lng } : prev));
    } catch {
      setGpsStatus('Failed to sync GPS coordinates to server.');
    }
  }, []);

  const stopGPSWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingGPS(false);
  }, []);

  useEffect(() => () => stopGPSWatch(), [stopGPSWatch]);

  const toggleLiveGPS = () => {
    if (sharingGPS) {
      stopGPSWatch();
      setGpsStatus('Live GPS sharing paused.');
      return;
    }
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported on this device/browser.');
      return;
    }
    setSharingGPS(true);
    setGpsStatus('Requesting GPS location permission...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        sendCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      (err) => {
        setGpsStatus(`GPS unavailable (${err.message}).`);
        setSharingGPS(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    );
  };

  const pingGPSOnce = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        sendCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        toast.success('Current location updated.');
      },
      (err) => {
        toast.error(`Location permission required (${err.message}).`);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const updateStatus = async (orderId, nextStatus) => {
    setUpdatingId(orderId);
    try {
      await axios.patch(
        `${API_URL}/api/payment/delivery/orders/${orderId}/status/`,
        {
          delivery_status: nextStatus,
          failure_reason: failureNotes[orderId] || '',
        },
        { headers: getAuthHeaders() }
      );
      toast.success(`Delivery updated to ${nextStatus.replace('_', ' ')}`);
      await fetchDashboard();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not update delivery status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const activeOrders = orders.filter((o) =>
    ['assigned', 'picked_up', 'on_the_way'].includes(o.delivery_status)
  );
  const pastOrders = orders.filter((o) => !['assigned', 'picked_up', 'on_the_way'].includes(o.delivery_status));

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow space-y-5">
        {/* Rider Header Card */}
        <section className="bg-white border border-slate-200 rounded-md p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="px-2.5 py-0.5 text-[11px] font-extrabold uppercase rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              Delivery Personnel Workspace
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              {profile ? `Hello, ${profile.full_name}` : 'Delivery Dashboard'}
            </h1>
            {profile && (
              <p className="text-xs text-slate-500 mt-0.5 capitalize">
                Vehicle: {profile.vehicle_type} {profile.vehicle_number ? `(${profile.vehicle_number})` : ''} &bull; Status:{' '}
                <strong className="text-slate-800">{profile.availability_status.replace('_', ' ')}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={pingGPSOnce}
              className="px-3.5 py-2 bg-white border border-slate-300 hover:border-blue-500 text-xs font-bold rounded cursor-pointer"
            >
              Ping GPS Once
            </button>
            <button
              type="button"
              onClick={toggleLiveGPS}
              className={`px-4 py-2 text-xs font-bold rounded text-white cursor-pointer transition-colors ${
                sharingGPS ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {sharingGPS ? 'Stop Live GPS Tracking' : 'Share Live GPS Location'}
            </button>
          </div>
        </section>

        <div className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>GPS Telemetry:</strong> {gpsStatus}
          </span>
          <span className="text-[11px] text-blue-700">
            Active tasks: <strong>{activeOrders.length}</strong> &bull; Completed/Closed: <strong>{pastOrders.length}</strong>
          </span>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-500">
            Loading assigned deliveries...
          </div>
        ) : (
          <>
            {/* Active Deliveries */}
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Active Assigned Deliveries</h2>

              {activeOrders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-500">
                  No active delivery tasks assigned to you right now.
                </div>
              ) : (
                activeOrders.map((order) => {
                  const snap = order.delivery_address_snapshot || {};
                  const customerName = order.shipping_name || snap.full_name || 'Customer';
                  const customerPhone = order.shipping_phone || snap.phone || '';
                  const badgeStyle = DELIVERY_STATUS_STYLE[order.delivery_status] || DELIVERY_STATUS_STYLE.assigned;
                  const navUrl =
                    order.delivery_lat != null && order.delivery_lng != null
                      ? `https://www.openstreetmap.org/directions?to=${order.delivery_lat},${order.delivery_lng}`
                      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(order.shipping_address || '')}`;

                  return (
                    <div
                      key={order.id}
                      className="bg-white border border-slate-200 rounded-md overflow-hidden shadow-xs"
                    >
                      <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-base font-extrabold text-slate-900">
                              {order.order_number}
                            </span>
                            <span className={`px-2.5 py-0.5 text-xs font-bold border rounded capitalize ${badgeStyle}`}>
                              {order.delivery_status.replace('_', ' ')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {order.eta?.label || 'Local express dispatch'} &bull; Order Total:{' '}
                            <strong className="text-slate-900">{formatPrice(order.total_amount)}</strong>
                          </p>
                        </div>

                        <a
                          href={navUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded"
                        >
                          Open Navigation &rarr;
                        </a>
                      </div>

                      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-6 space-y-3 text-sm">
                          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded">
                            <p className="text-[11px] font-bold uppercase text-slate-500">Customer &amp; Drop Address</p>
                            <p className="text-sm font-bold text-slate-900 mt-1">{customerName}</p>
                            {customerPhone && (
                              <a href={`tel:${customerPhone}`} className="text-xs font-semibold text-blue-700 hover:underline">
                                Call {customerPhone}
                              </a>
                            )}
                            <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">
                              {order.shipping_address || 'No street text provided'}
                            </p>
                            {snap.landmark && (
                              <p className="text-[11px] text-slate-500 mt-1">Landmark: {snap.landmark}</p>
                            )}
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-500 mb-1.5">Items to Deliver</p>
                            <ul className="space-y-1 text-xs text-slate-700">
                              {(order.items || []).map((it) => (
                                <li key={it.id} className="flex justify-between">
                                  <span>
                                    {it.product_name} &times; {it.quantity}
                                  </span>
                                  <span className="font-semibold">{formatPrice(it.subtotal)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Status Workflow Buttons */}
                          <div className="pt-2 space-y-2.5">
                            <div className="flex flex-wrap gap-2">
                              {order.delivery_status === 'assigned' && (
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => updateStatus(order.id, 'picked_up')}
                                  className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-extrabold rounded cursor-pointer"
                                >
                                  1. Mark Picked Up
                                </button>
                              )}
                              {order.delivery_status === 'picked_up' && (
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => updateStatus(order.id, 'on_the_way')}
                                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold rounded cursor-pointer"
                                >
                                  2. Mark On the Way
                                </button>
                              )}
                              {['assigned', 'picked_up', 'on_the_way'].includes(order.delivery_status) && (
                                <button
                                  type="button"
                                  disabled={updatingId === order.id}
                                  onClick={() => updateStatus(order.id, 'delivered')}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded cursor-pointer"
                                >
                                  Mark Delivered
                                </button>
                              )}
                            </div>

                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={failureNotes[order.id] || ''}
                                onChange={(e) =>
                                  setFailureNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                                }
                                placeholder="Failure reason if unreachable..."
                                className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                              />
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => updateStatus(order.id, 'failed')}
                                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-bold rounded cursor-pointer"
                              >
                                Delivery Failed
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-6 space-y-2">
                          <LeafletMap
                            heightClass="h-64"
                            center={[
                              order.delivery_lat || storeHub?.lat || 27.7172,
                              order.delivery_lng || storeHub?.lng || 85.324,
                            ]}
                            storeHub={
                              storeHub
                                ? { lat: storeHub.lat, lng: storeHub.lng, label: storeHub.name }
                                : null
                            }
                            destination={
                              order.delivery_lat != null && order.delivery_lng != null
                                ? { lat: order.delivery_lat, lng: order.delivery_lng, label: customerName }
                                : null
                            }
                            driverPosition={
                              profile?.current_lat != null && profile?.current_lng != null
                                ? { lat: profile.current_lat, lng: profile.current_lng, label: 'You' }
                                : null
                            }
                          />
                          {order.delivery_lat == null && (
                            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                              Customer coordinates not pinned — showing Xitei Hub map; tap Open Navigation for street directions.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </section>

            {/* Completed / Past History */}
            {pastOrders.length > 0 && (
              <section className="bg-white border border-slate-200 rounded-md p-5 shadow-xs space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Recent Completed / Closed Deliveries</h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {pastOrders.map((o) => (
                    <div key={o.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-900">{o.order_number}</span>
                        <span className="text-slate-500 ml-2">{o.shipping_address}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 font-bold border rounded capitalize ${
                          DELIVERY_STATUS_STYLE[o.delivery_status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {o.delivery_status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default DeliveryDashboard;
