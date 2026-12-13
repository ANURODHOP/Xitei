import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL, getAvailableStock } from '../utils/api';
import { useAuth } from './AuthContext';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState({ items: [], total: 0, has_stock_issues: false });
  const [loading, setLoading] = useState(true);

  const refreshCart = useCallback(async () => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    if (!token) {
      setCart({ items: [], total: 0, has_stock_issues: false });
      setLoading(false);
      return { items: [], total: 0, has_stock_issues: false };
    }
    try {
      const res = await axios.get(`${API_URL}/api/cart/`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true,
      });
      setCart(res.data);
      return res.data;
    } catch {
      setCart({ items: [], total: 0, has_stock_issues: false });
      return { items: [], total: 0, has_stock_issues: false };
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCart();
  }, [isAuthenticated, refreshCart]);

  const addToCart = async (productId, quantity = 1) => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    if (!token) {
      return { success: false, unauthenticated: true, error: 'Please sign in to add items to your cart.' };
    }
    try {
      await axios.post(
        `${API_URL}/api/cart/add/`,
        { product_id: productId, quantity },
        {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        }
      );
      await refreshCart();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to add to cart' };
    }
  };

  const updateQuantity = async (itemId, quantity) => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    try {
      await axios.patch(
        `${API_URL}/api/cart/items/${itemId}/update/`,
        { quantity },
        {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        }
      );
      await refreshCart();
      return { success: true };
    } catch (err) {
      await refreshCart();
      return { success: false, error: err.response?.data?.error || 'Failed to update quantity' };
    }
  };

  const removeItem = async (itemId) => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');
    try {
      await axios.delete(`${API_URL}/api/cart/items/${itemId}/remove/`, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true,
      });
      await refreshCart();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.response?.data?.error || 'Failed to remove item' };
    }
  };

  const getItemQuantity = (productId) => {
    const item = cart.items?.find((i) => i.product.id === productId);
    return item ? item.quantity : 0;
  };

  const getCartItemByProductId = (productId) => {
    return cart.items?.find((i) => i.product.id === productId);
  };

  const getTotalItems = () => (cart.items ?? []).reduce((sum, item) => sum + item.quantity, 0);

  const getTotalPrice = () => {
    return (cart.items ?? [])
      .reduce((sum, item) => sum + parseFloat(item.product.price) * item.quantity, 0)
      .toFixed(2);
  };

  const hasStockIssues = () => {
    return (cart.items ?? []).some((item) => {
      const available = getAvailableStock(item.product);
      return available <= 0 || item.quantity > available;
    });
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        setCart,
        loading,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        getItemQuantity,
        getCartItemByProductId,
        getTotalItems,
        getTotalPrice,
        hasStockIssues,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);
