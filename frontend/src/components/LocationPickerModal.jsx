import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAddresses } from '../context/AddressContext';
import AddressManager from './AddressManager';

const PRESET_AREAS = [
  { label: 'Lazimpat & Durbar Marg', city: 'Kathmandu', lat: 27.7215, lng: 85.3204 },
  { label: 'New Baneshwor & Shankhamul', city: 'Kathmandu', lat: 27.6915, lng: 85.342 },
  { label: 'Jhamsikhel & Pulchowk', city: 'Lalitpur', lat: 27.6798, lng: 85.3114 },
  { label: 'Patan Durbar Hub', city: 'Lalitpur', lat: 27.6727, lng: 85.3253 },
];

const LocationPickerModal = ({ isOpen, onClose }) => {
  const { isAuthenticated } = useAuth();
  const { guestLocation, setGuestLocation } = useAddresses();
  const [customArea, setCustomArea] = useState(guestLocation?.label || '');

  if (!isOpen) return null;

  const handleSelectPreset = (preset) => {
    setGuestLocation(preset);
    onClose();
  };

  const handleSaveCustomGuest = (e) => {
    e.preventDefault();
    if (!customArea.trim()) return;
    setGuestLocation({
      label: customArea.trim(),
      city: 'Kathmandu Valley',
      lat: 27.7172,
      lng: 85.324,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-lg shadow-xl border border-slate-200 p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Choose Delivery Location</h2>
            <p className="text-xs text-slate-500">
              Xitei delivers groceries, snacks, drinks, and essentials from our nearest micro-hub.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location selector"
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {isAuthenticated ? (
          <AddressManager
            selectable
            onSelectAddress={() => {
              onClose();
            }}
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PRESET_AREAS.map((area) => {
                const selected = guestLocation?.label === area.label;
                return (
                  <button
                    key={area.label}
                    type="button"
                    onClick={() => handleSelectPreset(area)}
                    className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 hover:border-blue-300 bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold">{area.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{area.city} &bull; Est. 20–30 min</p>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSaveCustomGuest} className="flex gap-2">
              <input
                type="text"
                value={customArea}
                onChange={(e) => setCustomArea(e.target.value)}
                placeholder="Or enter your neighbourhood / street..."
                className="flex-1 px-3 py-2 border border-slate-300 rounded text-xs focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded cursor-pointer"
              >
                Apply
              </button>
            </form>

            <div className="bg-blue-50 border border-blue-100 rounded-md p-3 flex items-center justify-between gap-3">
              <p className="text-xs text-blue-900">
                Sign in to pin exact delivery coordinates and save multiple addresses.
              </p>
              <Link
                to="/login"
                onClick={onClose}
                className="px-3 py-1.5 bg-blue-700 text-white text-xs font-bold rounded shrink-0"
              >
                Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LocationPickerModal;
