import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useAddresses } from '../context/AddressContext';
import LeafletMap from './LeafletMap';

const EMPTY_FORM = {
  label: 'Home',
  full_name: '',
  phone: '',
  house_number: '',
  street: '',
  area: '',
  city: 'Kathmandu',
  state: 'Bagmati',
  postal_code: '44600',
  landmark: '',
  latitude: 27.7172,
  longitude: 85.324,
  is_default: false,
};

const AddressManager = ({ selectable = false, onSelectAddress = null }) => {
  const {
    addresses,
    selectedAddressId,
    setSelectedAddressId,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    loading,
  } = useAddresses();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [mapQuery, setMapQuery] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [geoMessage, setGeoMessage] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, is_default: addresses.length === 0 });
    setGeoMessage('');
    setShowForm(true);
  };

  const openEdit = (addr) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label || 'Home',
      full_name: addr.full_name || '',
      phone: addr.phone || '',
      house_number: addr.house_number || '',
      street: addr.street || '',
      area: addr.area || '',
      city: addr.city || '',
      state: addr.state || '',
      postal_code: addr.postal_code || '',
      landmark: addr.landmark || '',
      latitude: addr.latitude != null ? Number(addr.latitude) : 27.7172,
      longitude: addr.longitude != null ? Number(addr.longitude) : 85.324,
      is_default: Boolean(addr.is_default),
    });
    setGeoMessage('');
    setShowForm(true);
  };

  const handlePinSelect = async (lat, lng) => {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
    setGeoMessage(`Pin set to ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
      );
      if (res.ok) {
        const data = await res.json();
        const a = data.address || {};
        setForm((prev) => ({
          ...prev,
          street: prev.street || a.road || a.pedestrian || '',
          area: prev.area || a.suburb || a.neighbourhood || a.village || '',
          city: prev.city || a.city || a.town || a.county || 'Kathmandu',
          state: prev.state || a.state || 'Bagmati',
          postal_code: prev.postal_code || a.postcode || '44600',
        }));
      }
    } catch {
      // Graceful fallback: coordinates are still saved even if reverse geocoding is offline
    }
  };

  const handleMapSearch = async (e) => {
    e.preventDefault();
    const q = mapQuery.trim();
    if (!q) return;
    setGeocoding(true);
    setGeoMessage('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`
      );
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        const hit = list[0];
        const lat = Number(parseFloat(hit.lat).toFixed(6));
        const lng = Number(parseFloat(hit.lon).toFixed(6));
        setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        setGeoMessage(`Centered near ${hit.display_name.split(',').slice(0, 2).join(',')}`);
      } else {
        setGeoMessage('Location not found on OpenStreetMap. Click or drag the map pin manually.');
      }
    } catch {
      setGeoMessage('OpenStreetMap search unavailable. Enter address fields and drag pin manually.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleUseCurrentGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handlePinSelect(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => {
        toast.info('Location permission declined. Click or drag the pin on the map instead.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const required = ['full_name', 'phone', 'house_number', 'street', 'area', 'city', 'state', 'postal_code'];
    for (const key of required) {
      if (!String(form[key] || '').trim()) {
        toast.error(`Please fill in ${key.replace('_', ' ')}.`);
        return;
      }
    }
    setSaving(true);
    const res = await saveAddress(form, editingId);
    setSaving(false);
    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(editingId ? 'Address updated.' : 'Address saved.');
    setShowForm(false);
    if (onSelectAddress && res.data) {
      onSelectAddress(res.data);
    }
  };

  const handleDelete = async (id) => {
    const res = await deleteAddress(id);
    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.info('Address removed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Saved Delivery Addresses</h3>
          <p className="text-xs text-slate-500">
            Select a saved address or drop a map pin for exact quick-commerce delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
          className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded cursor-pointer transition-colors"
        >
          {showForm ? 'Cancel' : '+ Add New Address'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Delivery Address' : 'New Delivery Address'}
            </h4>
            <button
              type="button"
              onClick={handleUseCurrentGPS}
              className="px-2.5 py-1 bg-white border border-slate-300 hover:border-blue-500 text-slate-700 text-xs font-semibold rounded cursor-pointer"
            >
              Use Current GPS
            </button>
          </div>

          {/* OpenStreetMap search + interactive Leaflet pin selector */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={mapQuery}
                onChange={(e) => setMapQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleMapSearch(e);
                  }
                }}
                placeholder="Search locality on OpenStreetMap (e.g. Baneshwor, Lazimpat)..."
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleMapSearch}
                disabled={geocoding}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded cursor-pointer disabled:opacity-60"
              >
                {geocoding ? 'Searching...' : 'Find'}
              </button>
            </div>
            <LeafletMap
              heightClass="h-52 sm:h-60"
              selectable
              center={[Number(form.latitude) || 27.7172, Number(form.longitude) || 85.324]}
              markerPosition={{ lat: form.latitude, lng: form.longitude }}
              onSelectCoordinates={handlePinSelect}
            />
            <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500">
              <span>Click map or drag pin to refine delivery spot (powered by OpenStreetMap).</span>
              <span className="font-mono">
                {geoMessage ||
                  `${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Label</label>
              <select
                value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              >
                <option value="Home">Home</option>
                <option value="Work">Work</option>
                <option value="Hostel">Hostel</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Recipient Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                House / Flat / Building No. *
              </label>
              <input
                type="text"
                required
                value={form.house_number}
                onChange={(e) => setForm({ ...form, house_number: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Street / Road *</label>
              <input
                type="text"
                required
                value={form.street}
                onChange={(e) => setForm({ ...form, street: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Area / Locality *</label>
              <input
                type="text"
                required
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">State / Province *</label>
              <input
                type="text"
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Postal Code *</label>
              <input
                type="text"
                required
                value={form.postal_code}
                onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Landmark / Delivery Instructions (optional)
            </label>
            <input
              type="text"
              value={form.landmark}
              onChange={(e) => setForm({ ...form, landmark: e.target.value })}
              placeholder="e.g., Opposite city pharmacy, call on arrival"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                className="rounded border-slate-300"
              />
              Set as default delivery address
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      {loading && addresses.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">Loading saved addresses...</div>
      ) : addresses.length === 0 ? (
        <div className="border border-dashed border-slate-300 rounded-md p-6 text-center bg-slate-50">
          <p className="text-sm font-bold text-slate-800">No saved delivery addresses yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Add an address with your map pin to speed up 20–30 minute quick delivery.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {addresses.map((addr) => {
            const active = selectedAddressId === addr.id;
            return (
              <div
                key={addr.id}
                onClick={() => {
                  if (selectable) {
                    setSelectedAddressId(addr.id);
                    if (onSelectAddress) onSelectAddress(addr);
                  }
                }}
                className={`border rounded-md p-3.5 transition-colors ${
                  selectable ? 'cursor-pointer' : ''
                } ${
                  active && selectable
                    ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-slate-900 text-white">
                      {addr.label}
                    </span>
                    {addr.is_default && (
                      <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Default
                      </span>
                    )}
                  </div>
                  {selectable && (
                    <span className="text-[11px] font-bold text-blue-700">
                      {active ? 'Selected' : 'Select'}
                    </span>
                  )}
                </div>

                <p className="text-sm font-bold text-slate-900 mt-2">
                  {addr.full_name}{' '}
                  <span className="font-normal text-xs text-slate-500">&bull; {addr.phone}</span>
                </p>
                <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                  {addr.house_number}, {addr.street}, {addr.area}, {addr.city}, {addr.state} -{' '}
                  {addr.postal_code}
                </p>
                {addr.landmark && (
                  <p className="text-[11px] text-slate-500 mt-1">Landmark: {addr.landmark}</p>
                )}

                <div
                  className="flex flex-wrap items-center gap-3 mt-3 pt-2.5 border-t border-slate-100 text-xs font-semibold"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openEdit(addr)}
                    className="text-blue-700 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                  {!addr.is_default && (
                    <button
                      type="button"
                      onClick={() => setDefaultAddress(addr.id)}
                      className="text-slate-700 hover:underline cursor-pointer"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="text-red-600 hover:underline cursor-pointer ml-auto"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AddressManager;
