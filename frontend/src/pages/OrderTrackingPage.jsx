import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import LeafletMap from '../components/LeafletMap';
import { API_URL, formatPrice, getAuthHeaders } from '../utils/api';

const PROGRESS_STEPS = [
  { key: 'unassigned', label: 'Order Placed & Packing' },
  { key: 'assigned', label: 'Rider Assigned' },
  { key: 'picked_up', label: 'Picked Up from Hub' },
  { key: 'on_the_way', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

const OrderTrackingPage = () => {
  const { id } = useParams();
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchTracking = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/api/payment/orders/${id}/tracking/`, {
        headers: getAuthHeaders(),
      });
      setTracking(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load order tracking.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTracking();
  }, [fetchTracking]);

  // Poll every 12 seconds strictly while the order is active (stops once delivered, cancelled, or failed)
  useEffect(() => {
    if (!tracking) return undefined;
    const isTerminal =
      tracking.status === 'cancelled' ||
      tracking.status === 'delivered' ||
      tracking.delivery_status === 'delivered' ||
      tracking.delivery_status === 'failed';
    if (isTerminal) return undefined;

    const timer = window.setInterval(fetchTracking, 12000);
    return () => window.clearInterval(timer);
  }, [tracking, fetchTracking]);

  const currentStageIndex = tracking
    ? PROGRESS_STEPS.findIndex((s) => s.key === tracking.delivery_status)
    : 0;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/orders" className="text-xs font-bold text-blue-700 hover:underline">
              &larr; Back to My Orders
            </Link>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              {tracking ? `Live Tracking • ${tracking.order_number}` : 'Order Tracking'}
            </h1>
          </div>
          <button
            type="button"
            onClick={fetchTracking}
            className="px-3.5 py-2 bg-white border border-slate-300 hover:border-blue-500 text-xs font-bold rounded cursor-pointer"
          >
            Refresh Status
          </button>
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-500">
            Loading live tracking map...
          </div>
        ) : error ? (
          <div className="bg-white border border-red-200 rounded-md p-8 text-center">
            <p className="text-sm font-bold text-red-700">{error}</p>
            <Link to="/orders" className="inline-block mt-4 px-4 py-2 bg-blue-700 text-white text-xs font-bold rounded">
              Return to Orders
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Map & Live Progress */}
            <div className="lg:col-span-8 space-y-4">
              {/* Honest ETA & Status Card */}
              <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase rounded bg-blue-50 text-blue-800 border border-blue-200">
                      {tracking.status === 'cancelled'
                        ? 'Cancelled'
                        : tracking.delivery_status === 'failed'
                        ? 'Delivery Failed'
                        : PROGRESS_STEPS[Math.max(0, currentStageIndex)]?.label}
                    </span>
                    <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                      {tracking.eta?.label || 'Delivery Update'}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">{tracking.eta?.note}</p>
                    {tracking.delivery_failure_reason && (
                      <p className="text-xs font-semibold text-red-700 mt-2">
                        Reason: {tracking.delivery_failure_reason}
                      </p>
                    )}
                  </div>
                  {tracking.eta?.distance_km != null && (
                    <div className="px-3 py-2 bg-slate-50 border border-slate-200 rounded text-right">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Distance</p>
                      <p className="text-sm font-extrabold text-slate-900">
                        {tracking.eta.distance_km} km
                      </p>
                    </div>
                  )}
                </div>

                {/* Stepper */}
                {tracking.status !== 'cancelled' && tracking.delivery_status !== 'failed' && (
                  <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const done = currentStageIndex >= idx;
                      return (
                        <div
                          key={step.key}
                          className={`p-2.5 rounded border text-center ${
                            done
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-slate-50 border-slate-200 text-slate-400'
                          }`}
                        >
                          <p className="text-[10px] font-extrabold uppercase">Step {idx + 1}</p>
                          <p className="text-xs font-bold mt-0.5 leading-tight">{step.label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* OpenStreetMap Route & Live Rider Marker */}
              <div className="bg-white border border-slate-200 rounded-md p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    OpenStreetMap Delivery Map
                  </h3>
                  <span className="text-[11px] font-medium text-slate-500">
                    {tracking.tracking_active
                      ? tracking.delivery_person?.current_lat != null
                        ? `Rider GPS synced${
                            tracking.delivery_person.location_updated_at
                              ? ` (${new Date(tracking.delivery_person.location_updated_at).toLocaleTimeString()})`
                              : ''
                          }`
                        : 'Rider assigned — waiting for rider device GPS ping'
                      : tracking.status === 'delivered'
                      ? 'Tracking stopped after delivery completion'
                      : 'Tracking activates once rider is assigned'}
                  </span>
                </div>

                <LeafletMap
                  heightClass="h-80 sm:h-96"
                  center={[
                    tracking.destination?.lat || tracking.store_hub?.lat || 27.7172,
                    tracking.destination?.lng || tracking.store_hub?.lng || 85.324,
                  ]}
                  storeHub={
                    tracking.store_hub
                      ? {
                          lat: tracking.store_hub.lat,
                          lng: tracking.store_hub.lng,
                          label: tracking.store_hub.name,
                        }
                      : null
                  }
                  destination={
                    tracking.destination?.lat != null && tracking.destination?.lng != null
                      ? {
                          lat: tracking.destination.lat,
                          lng: tracking.destination.lng,
                          label: 'Your Pin',
                        }
                      : null
                  }
                  driverPosition={
                    tracking.tracking_active &&
                    tracking.delivery_person?.current_lat != null &&
                    tracking.delivery_person?.current_lng != null
                      ? {
                          lat: tracking.delivery_person.current_lat,
                          lng: tracking.delivery_person.current_lng,
                          label: tracking.delivery_person.full_name,
                        }
                      : null
                  }
                />

                {tracking.destination?.lat == null && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                    Exact delivery coordinates were not pinned for this order; showing Xitei Hub &amp; regional map.
                  </p>
                )}
              </div>
            </div>

            {/* Right Rider & Order Details */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 pb-2.5 mb-3 border-b border-slate-200">
                  Assigned Delivery Partner
                </h3>
                {tracking.delivery_person ? (
                  <div className="space-y-2 text-sm">
                    <p className="text-base font-extrabold text-slate-900">
                      {tracking.delivery_person.full_name}
                    </p>
                    <p className="text-xs text-slate-600 capitalize">
                      Vehicle: {tracking.delivery_person.vehicle_type}
                      {tracking.delivery_person.vehicle_number
                        ? ` (${tracking.delivery_person.vehicle_number})`
                        : ''}
                    </p>
                    <p className="text-xs text-slate-700 font-semibold">
                      Phone:{' '}
                      <a
                        href={`tel:${tracking.delivery_person.phone}`}
                        className="text-blue-700 hover:underline"
                      >
                        {tracking.delivery_person.phone}
                      </a>
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Your order is being packed at the hub. A delivery rider will be assigned shortly.
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 pb-2.5 mb-3 border-b border-slate-200">
                  Delivery Destination Snapshot
                </h3>
                <p className="text-sm font-bold text-slate-900">{tracking.destination?.name}</p>
                {tracking.destination?.phone && (
                  <p className="text-xs text-slate-500 mt-0.5">{tracking.destination.phone}</p>
                )}
                <p className="text-xs text-slate-700 mt-2 leading-relaxed">
                  {tracking.destination?.address_summary || 'Address not recorded'}
                </p>
                {tracking.destination?.snapshot?.landmark && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Landmark: {tracking.destination.snapshot.landmark}
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-5 shadow-xs">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 pb-2.5 mb-3 border-b border-slate-200">
                  Order Items
                </h3>
                <ul className="divide-y divide-slate-100 text-xs">
                  {(tracking.items || []).map((item) => (
                    <li key={item.id} className="py-2 flex justify-between gap-2">
                      <span className="text-slate-700">
                        {item.product_name} &times; {item.quantity}
                      </span>
                      <span className="font-bold text-slate-900">{formatPrice(item.subtotal)}</span>
                    </li>
                  ))}
                </ul>
                <div className="pt-3 mt-2 border-t border-slate-200 flex justify-between text-sm font-extrabold">
                  <span>Total</span>
                  <span>{formatPrice(tracking.total_amount)}</span>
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

export default OrderTrackingPage;
