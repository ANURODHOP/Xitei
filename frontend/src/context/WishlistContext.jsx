import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { API_URL, getAuthHeaders } from '../utils/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();

export const WishlistProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    if (!token) {
      setWishlistItems([]);
      return [];
    }
    setWishlistLoading(true);
    try {
      const res = await axios.get(`${API_URL}/api/products/wishlist/`, {
        headers: getAuthHeaders(),
      });
      const items = Array.isArray(res.data) ? res.data : [];
      setWishlistItems(items);
      return items;
    } catch {
      setWishlistItems([]);
      return [];
    } finally {
      setWishlistLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshWishlist();
  }, [isAuthenticated, refreshWishlist]);

  const isWishlisted = useCallback(
    (productId) => wishlistItems.some((item) => item.product?.id === productId),
    [wishlistItems]
  );

  const toggleWishlist = async (productId) => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    if (!token) {
      toast.info('Please sign in to save items to your wishlist.');
      return { success: false, unauthenticated: true };
    }
    try {
      const res = await axios.post(
        `${API_URL}/api/products/wishlist/toggle/`,
        { product_id: productId },
        { headers: getAuthHeaders() }
      );
      await refreshWishlist();
      toast.success(
        res.data?.wishlisted ? 'Saved to your wishlist' : 'Removed from wishlist',
        { autoClose: 1600 }
      );
      return { success: true, wishlisted: Boolean(res.data?.wishlisted) };
    } catch {
      toast.error('Could not update wishlist.');
      return { success: false };
    }
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        wishlistLoading,
        refreshWishlist,
        isWishlisted,
        toggleWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useWishlist = () => useContext(WishlistContext);
