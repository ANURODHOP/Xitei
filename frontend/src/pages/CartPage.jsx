import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useCart } from '../context/CartContext';
import { formatPrice, getAvailableStock, getImageUrl, getStockMeta } from '../utils/api';

const CartPage = () => {
  const { cart, loading, refreshCart, updateQuantity, removeItem, getTotalPrice, hasStockIssues } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const handleQty = async (item, nextQty) => {
    if (nextQty <= 0) {
      await removeItem(item.id);
      return;
    }
    const available = getAvailableStock(item.product);
    if (nextQty > available) {
      toast.error(`Only ${available} units are available.`);
      return;
    }
    const res = await updateQuantity(item.id, nextQty);
    if (!res.success) {
      toast.error(res.error);
    }
  };

  const items = cart?.items || [];
  const stockIssues = hasStockIssues();

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 flex-grow">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Shopping Cart</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Review item quantities and stock availability before checkout
            </p>
          </div>
          <Link to="/home" className="text-sm font-medium text-gray-700 hover:text-gray-900 underline">
            &larr; Continue Shopping
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-gray-200 rounded-lg p-8 text-center text-sm text-gray-500">
            Loading your cart...
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">Your cart is empty</h2>
            <p className="text-sm text-gray-500 mt-1">Explore our catalog to add items to your cart.</p>
            <Link
              to="/home"
              className="inline-block mt-5 px-6 py-2.5 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Cart Items List */}
            <div className="lg:col-span-8 bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
              {items.map((item) => {
                const imgSrc = getImageUrl(item.product.image);
                const stockMeta = getStockMeta(item.product);
                const outOfStock = stockMeta.available <= 0;
                const exceeds = item.quantity > stockMeta.available;

                return (
                  <div key={item.id} className="p-5 flex flex-col sm:flex-row gap-5">
                    <Link
                      to={`/products/${item.product.id}`}
                      className="w-24 h-24 bg-white border border-gray-200 rounded-md shrink-0 flex items-center justify-center overflow-hidden"
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={item.product.name}
                          className={`w-full h-full object-contain p-2 ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                        />
                      ) : (
                        <span className="text-xs text-gray-400">No img</span>
                      )}
                    </Link>

                    <div className="flex-grow min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-gray-500 uppercase tracking-wider">
                            {item.product.category?.name || 'General'}
                          </p>
                          <Link
                            to={`/products/${item.product.id}`}
                            className="text-base font-semibold text-gray-900 hover:underline"
                          >
                            {item.product.name}
                          </Link>
                        </div>
                        <p className="text-base font-bold text-gray-900 shrink-0">
                          {formatPrice(Number(item.product.price) * item.quantity)}
                        </p>
                      </div>

                      <div className="mt-1 flex items-center gap-3 text-xs">
                        <span className="text-gray-500">Unit price: {formatPrice(item.product.price)}</span>
                        <span className={`font-semibold ${stockMeta.textClass}`}>{stockMeta.label}</span>
                      </div>

                      {exceeds && (
                        <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs font-medium text-red-700">
                          {outOfStock
                            ? 'This item is currently out of stock. Please remove it to proceed.'
                            : `Only ${stockMeta.available} units are currently available. Please lower the quantity.`}
                        </div>
                      )}

                      <div className="mt-4 flex items-center justify-between">
                        <div className="inline-flex items-center border border-gray-300 rounded-md h-9 bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleQty(item, item.quantity - 1)}
                            className="w-9 h-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer"
                          >
                            &minus;
                          </button>
                          <span className="w-10 text-center text-sm font-semibold text-gray-900 border-l border-r border-gray-200">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleQty(item, item.quantity + 1)}
                            disabled={item.quantity >= stockMeta.available}
                            className={`w-9 h-full flex items-center justify-center ${
                              item.quantity >= stockMeta.available
                                ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                                : 'bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer'
                            }`}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-xs font-medium text-gray-500 hover:text-red-600 cursor-pointer"
                        >
                          Remove item
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-4 bg-white border border-gray-200 rounded-lg p-6 sticky top-24">
              <h2 className="text-lg font-bold text-gray-900 pb-4 border-b border-gray-100">Order Summary</h2>

              <div className="py-4 space-y-2.5 text-sm border-b border-gray-100">
                <div className="flex justify-between text-gray-600">
                  <span>Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="font-medium text-gray-900">${getTotalPrice()}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Shipping</span>
                  <span className="text-emerald-700 font-medium">Free</span>
                </div>
              </div>

              <div className="py-4 flex justify-between items-center">
                <span className="text-base font-bold text-gray-900">Estimated Total</span>
                <span className="text-xl font-bold text-gray-900">${getTotalPrice()}</span>
              </div>

              {stockIssues && (
                <p className="mb-3 text-xs text-red-600 font-medium">
                  Fix stock issues on highlighted items before proceeding to checkout.
                </p>
              )}

              <button
                type="button"
                disabled={stockIssues}
                onClick={() => navigate('/checkout')}
                className="w-full py-3 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black transition-colors disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed cursor-pointer"
              >
                Proceed to Checkout
              </button>
            </aside>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CartPage;
