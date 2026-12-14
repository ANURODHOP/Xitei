import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { API_URL, getAuthHeaders } from '../utils/api';

const AddressContext = createContext();

const GUEST_LOC_KEY = 'xitei_guest_area';

export const AddressProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [guestLocation, setGuestLocationState] = useState(() => {
    try {
      const saved = localStorage.getItem(GUEST_LOC_KEY);
      return saved ? JSON.parse(saved) : { label: 'Kathmandu Valley', city: 'Kathmandu', lat: 27.7172, lng: 85.324 };
    } catch {
      return { label: 'Kathmandu Valley', city: 'Kathmandu', lat: 27.7172, lng: 85.324 };
    }
  });
  const [loading, setLoading] = useState(false);

  const fetchAddresses = useCallback(async () => {
    if (!isAuthenticated) {
      setAddresses([]);
      setSelectedAddressId(null);
      return [];
    }
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/api/auth/addresses/`, {
        headers: getAuthHeaders(),
      });
      const list = Array.isArray(res.data) ? res.data : [];
      setAddresses(list);
      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId((prev) => (list.some((a) => a.id === prev) ? prev : defaultAddr.id));
      } else {
        setSelectedAddressId(null);
      }
      return list;
    } catch {
      return [];
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  const saveAddress = async (payload, editId = null) => {
    try {
      const url = editId
        ? `${API_URL}/api/auth/addresses/${editId}/`
        : `${API_URL}/api/auth/addresses/`;
      const method = editId ? 'patch' : 'post';
      const res = await axios[method](url, payload, { headers: getAuthHeaders() });
      await fetchAddresses();
      if (res.data?.id) {
        setSelectedAddressId(res.data.id);
      }
      return { success: true, data: res.data };
    } catch (err) {
      const data = err.response?.data;
      const firstErr =
        typeof data === 'object' && data !== null
          ? Object.values(data).flat().join(' ')
          : 'Could not save address.';
      return { success: false, error: firstErr || 'Could not save address.' };
    }
  };

  const deleteAddress = async (id) => {
    try {
      await axios.delete(`${API_URL}/api/auth/addresses/${id}/`, {
        headers: getAuthHeaders(),
      });
      await fetchAddresses();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Could not delete address.' };
    }
  };

  const setDefaultAddress = async (id) => {
    try {
      await axios.post(
        `${API_URL}/api/auth/addresses/${id}/set-default/`,
        {},
        { headers: getAuthHeaders() }
      );
      setSelectedAddressId(id);
      await fetchAddresses();
      return { success: true };
    } catch {
      return { success: false, error: 'Could not update default address.' };
    }
  };

  const setGuestLocation = (loc) => {
    setGuestLocationState(loc);
    try {
      localStorage.setItem(GUEST_LOC_KEY, JSON.stringify(loc));
    } catch {
      // ignore storage errors
    }
  };

  const selectedAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.is_default) ||
    addresses[0] ||
    null;

  const displayAreaLabel = selectedAddress
    ? `${selectedAddress.label}: ${selectedAddress.area || selectedAddress.city}`
    : guestLocation?.label || 'Kathmandu Valley';

  return (
    <AddressContext.Provider
      value={{
        addresses,
        selectedAddress,
        selectedAddressId,
        setSelectedAddressId,
        guestLocation,
        setGuestLocation,
        displayAreaLabel,
        loading,
        fetchAddresses,
        saveAddress,
        deleteAddress,
        setDefaultAddress,
      }}
    >
      {children}
    </AddressContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAddresses = () => useContext(AddressContext);
