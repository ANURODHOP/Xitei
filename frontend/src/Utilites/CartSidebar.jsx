import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import StripePayment from '../components/StripePayment';
import { toast } from 'react-toastify';
import { formatPrice, getAvailableStock, getImageUrl, getStockMeta } from '../utils/api';

const CartSidebar = ({ isOpen, onClose }) => {
  const { cart, updateQuantity, removeItem, getTotalPrice, setCart, refreshCart, hasStockIssues } = useCart();
  const [checkoutMode, setCheckoutMode] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      refreshCart();
    } else {
      setCheckoutMode(false);
    }
  }, [isOpen, refreshCart]);

  const handlePaymentSuccess = () => {
    setCart({ items: [], total: 0, has_stock_issues: false });
    setCheckoutMode(false);
  };

  const handleUpdate = async (item, change) => {
    const newQuantity = item.quantity + change;
    if (newQuantity <= 0) {
      await removeItem(item.id);
      return;
    }
    const available = getAvailableStock(item.product);
    if (newQuantity > available) {
      toast.error(`Only ${available} units are available.`, { autoClose: 3000 });
      return;
    }
    const res = await updateQuantity(item.id, newQuantity);
    if (res && !res.success) {
      toast.error(res.error);
    }
  };

  if (!isOpen) return null;

  const stockIssuesExist = hasStockIssues();

  return (
    <>
      <div className="fixed inset-0 bg-black/45 z-40 transition-opacity" onClick={onClose} />
      <div className="fixed top-0 right-0 w-full max-w-md h-full bg-white shadow-xl z-50 flex flex-col border-l border-gray-200">
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {checkoutMode ? 'Express Checkout' : 'Shopping Cart'}
            </h2>
            <p className="text-xs text-gray-500">
              {cart.items?.length || 0} {(cart.items?.length || 0) === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 text-gray-400 hover:text-gray-700 rounded-md hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!checkoutMode ? (
          <>
            {!cart.items || cart.items.length === 0 ? (
              <div className="flex-grow flex flex-col items-center justify-center p-6 text-center">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4 text-gray-400">
                  <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-gray-700">Your cart is currently empty.</p>
                <p className="text-xs text-gray-500 mt-1">Browse the catalog to add products.</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 px-5 py-2.5 bg-gray-900 text-white rounded-md hover:bg-black transition-colors text-sm font-medium cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            ) : (
              <>
                <div className="flex-grow overflow-y-auto p-6">
                  <ul className="space-y-5">
                    {cart.items.map((item) => {
                      const imgSrc = getImageUrl(item.product.image);
                      const stockMeta = getStockMeta(item.product);
                      const outOfStock = stockMeta.available <= 0;
                      const exceedsStock = item.quantity > stockMeta.available;

                      return (
                        <li key={item.id} className="flex gap-4 border-b border-gray-100 pb-5 last:border-0 last:pb-0">
                          <Link
                            to={`/products/${item.product.id}`}
                            onClick={onClose}
                            className="w-20 h-20 bg-white rounded border border-gray-200 shrink-0 flex items-center justify-center overflow-hidden"
                          >
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.product.name}
                                className={`w-full h-full object-contain p-1.5 ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                              />
                            ) : (
                              <span className="text-[11px] text-gray-400">No img</span>
                            )}
                          </Link>

                          <div className="flex-grow flex flex-col justify-between min-w-0">
                            <div>
                              <div className="flex justify-between items-start gap-2">
                                <Link
                                  to={`/products/${item.product.id}`}
                                  onClick={onClose}
                                  className="text-sm font-medium text-gray-900 hover:underline line-clamp-2"
                                >
                                  {item.product.name}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  className="text-xs text-gray-400 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                                  title="Remove item"
                                >
                                  Remove
                                </button>
                              </div>
                              <p className="text-sm font-bold text-gray-900 mt-1">
                                {formatPrice(item.product.price)}
                              </p>
                            </div>

                            {exceedsStock && (
                              <p className="mt-1 text-xs font-medium text-red-600">
                                {outOfStock
                                  ? 'Out of stock — remove item to continue.'
                                  : `Only ${stockMeta.available} units are currently available.`}
                              </p>
                            )}

                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center border border-gray-300 rounded h-8 w-24 bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => handleUpdate(item, -1)}
                                  className="w-1/3 h-full flex items-center justify-center bg-gray-50 text-gray-700 hover:bg-gray-100 cursor-pointer"
                                >
                                  &minus;
                                </button>
                                <span className="w-1/3 h-full text-center text-xs font-semibold text-gray-900 flex items-center justify-center border-l border-r border-gray-200">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdate(item, 1)}
                                  disabled={item.quantity >= stockMeta.available}
                                  className={`w-1/3 h-full flex items-center justify-center ${
                                    item.quantity >= stockMeta.available
                                      ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                                      : 'bg-gray-50 text-gray-700 hover:bg-gray-100 cursor-pointer'
                                  }`}
                                >
                                  +
                                </button>
                              </div>

                              <span className={`text-xs font-medium ${stockMeta.textClass}`}>
                                {stockMeta.label}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="border-t border-gray-200 p-6 bg-gray-50 space-y-3">
                  <div className="flex justify-between items-center text-gray-900">
                    <span className="text-sm font-medium">Subtotal</span>
                    <span className="text-lg font-bold">${getTotalPrice()}</span>
                  </div>

                  {stockIssuesExist && (
                    <p className="text-xs text-red-600 font-medium">
                      Please adjust quantities to match current stock before checkout.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to="/cart"
                      onClick={onClose}
                      className="py-2.5 text-center border border-gray-300 bg-white text-gray-800 rounded-md hover:bg-gray-100 text-sm font-medium transition-colors"
                    >
                      View Cart
                    </Link>
                    <button
                      type="button"
                      disabled={stockIssuesExist}
                      onClick={() => {
                        onClose();
                        navigate('/checkout');
                      }}
                      className="py-2.5 bg-gray-900 text-white rounded-md hover:bg-black text-sm font-semibold transition-colors disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Checkout
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex-grow overflow-y-auto p-6">
            <button
              type="button"
              onClick={() => setCheckoutMode(false)}
              className="mb-4 text-sm font-medium text-gray-600 hover:text-gray-900 cursor-pointer"
            >
              &larr; Back to Cart
            </button>
            <StripePayment onPaymentSuccess={handlePaymentSuccess} onCloseCart={onClose} />
          </div>
        )}
      </div>
    </>
  );
};

export default CartSidebar;
