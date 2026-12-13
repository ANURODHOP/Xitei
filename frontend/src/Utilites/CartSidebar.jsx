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
      <div className="fixed inset-0 bg-slate-900/50 z-40 transition-opacity" onClick={onClose} />
      <div className="fixed top-0 right-0 w-full max-w-md h-full bg-white shadow-2xl z-50 flex flex-col border-l border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 bg-blue-800 text-white">
          <div>
            <h2 className="text-lg font-bold">
              {checkoutMode ? 'Express Checkout' : 'Shopping Cart'}
            </h2>
            <p className="text-xs text-blue-100">
              {cart.items?.length || 0} {(cart.items?.length || 0) === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="p-2 text-blue-100 hover:text-white rounded hover:bg-blue-700 transition-colors cursor-pointer"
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
                <div className="w-16 h-16 bg-blue-50 border border-blue-100 rounded-full flex items-center justify-center mb-4 text-blue-700">
                  <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272" />
                  </svg>
                </div>
                <p className="text-sm font-bold text-slate-800">Your cart is currently empty.</p>
                <p className="text-xs text-slate-500 mt-1">Browse the marketplace to add items.</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-5 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white rounded transition-colors text-sm font-bold cursor-pointer"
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
                        <li key={item.id} className="flex gap-4 border-b border-slate-100 pb-5 last:border-0 last:pb-0">
                          <Link
                            to={`/products/${item.product.id}`}
                            onClick={onClose}
                            className="w-20 h-20 bg-white rounded border border-slate-200 shrink-0 flex items-center justify-center overflow-hidden"
                          >
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.product.name}
                                className={`w-full h-full object-contain p-1.5 ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                              />
                            ) : (
                              <span className="text-[11px] text-slate-400">No img</span>
                            )}
                          </Link>

                          <div className="flex-grow flex flex-col justify-between min-w-0">
                            <div>
                              <div className="flex justify-between items-start gap-2">
                                <Link
                                  to={`/products/${item.product.id}`}
                                  onClick={onClose}
                                  className="text-sm font-semibold text-slate-900 hover:text-blue-700 line-clamp-2"
                                >
                                  {item.product.name}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => removeItem(item.id)}
                                  className="text-xs text-slate-400 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                                >
                                  Remove
                                </button>
                              </div>
                              <p className="text-sm font-extrabold text-slate-900 mt-1">
                                {formatPrice(item.product.price)}
                              </p>
                            </div>

                            {exceedsStock && (
                              <p className="mt-1 text-xs font-semibold text-red-600">
                                {outOfStock
                                  ? 'Out of stock — remove item to continue.'
                                  : `Only ${stockMeta.available} units are currently available.`}
                              </p>
                            )}

                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center border border-slate-300 rounded h-8 w-24 bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => handleUpdate(item, -1)}
                                  className="w-1/3 h-full flex items-center justify-center bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer font-bold"
                                >
                                  &minus;
                                </button>
                                <span className="w-1/3 h-full text-center text-xs font-bold text-slate-900 flex items-center justify-center border-l border-r border-slate-200">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUpdate(item, 1)}
                                  disabled={item.quantity >= stockMeta.available}
                                  className={`w-1/3 h-full flex items-center justify-center font-bold ${
                                    item.quantity >= stockMeta.available
                                      ? 'bg-slate-100 text-slate-300 cursor-not-allowed'
                                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer'
                                  }`}
                                >
                                  +
                                </button>
                              </div>

                              <span className={`text-xs font-semibold ${stockMeta.textClass}`}>
                                {stockMeta.label}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="border-t border-slate-200 p-6 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center text-slate-900">
                    <span className="text-sm font-semibold">Subtotal</span>
                    <span className="text-xl font-extrabold">${getTotalPrice()}</span>
                  </div>

                  {stockIssuesExist && (
                    <p className="text-xs text-red-600 font-semibold">
                      Please adjust quantities to match current stock before checkout.
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to="/cart"
                      onClick={onClose}
                      className="py-2.5 text-center border border-blue-700 bg-white text-blue-700 rounded hover:bg-blue-50 text-sm font-bold transition-colors"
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
                      className="py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded text-sm font-bold transition-colors disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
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
              className="mb-4 text-sm font-semibold text-blue-700 hover:underline cursor-pointer"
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
