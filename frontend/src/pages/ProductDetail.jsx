import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ProductCard from '../components/ProductCard';
import CartSidebar from '../Utilites/CartSidebar';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { API_URL, formatPrice, getDiscountPercent, getImageUrl, getStockMeta } from '../utils/api';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, getItemQuantity } = useCart();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [qtyError, setQtyError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadDetail = async () => {
      setLoading(true);
      setError(null);
      setQuantity(1);
      setQtyError('');
      try {
        const res = await axios.get(`${API_URL}/api/products/${id}/`);
        if (!active) return;
        setProduct(res.data);

        const allRes = await axios.get(`${API_URL}/api/products/`);
        if (!active) return;
        const rel = (allRes.data || [])
          .filter((p) => p.id !== res.data.id && p.category?.id === res.data.category?.id)
          .slice(0, 4);
        setRelated(rel);
      } catch {
        if (!active) return;
        setError('Product not found or failed to load.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDetail();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Navbar />
        <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 flex-grow">
          <div className="bg-white border border-gray-200 rounded-lg p-8 grid grid-cols-1 lg:grid-cols-2 gap-10 animate-pulse">
            <div className="aspect-square bg-gray-100 rounded-lg" />
            <div className="space-y-4">
              <div className="h-4 w-24 bg-gray-100 rounded" />
              <div className="h-8 w-3/4 bg-gray-100 rounded" />
              <div className="h-7 w-32 bg-gray-100 rounded" />
              <div className="h-24 w-full bg-gray-100 rounded" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Navbar />
        <main className="max-w-3xl mx-auto w-full px-4 py-16 flex-grow text-center">
          <div className="bg-white border border-gray-200 rounded-lg p-10">
            <h1 className="text-xl font-bold text-gray-900">Product Unavailable</h1>
            <p className="text-sm text-gray-500 mt-2">{error || 'We could not find that product.'}</p>
            <Link
              to="/home"
              className="inline-block mt-6 px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-black"
            >
              Back to Shop
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const imgSrc = getImageUrl(product.image);
  const stockMeta = getStockMeta(product);
  const outOfStock = stockMeta.status === 'out_of_stock';
  const discountPct = getDiscountPercent(product.price, product.original_price);
  const alreadyInCart = isAuthenticated ? getItemQuantity(product.id) : 0;
  const maxSelectable = Math.max(0, stockMeta.available - alreadyInCart);

  const handleQtyChange = (val) => {
    if (val === '') {
      setQuantity('');
      setQtyError('');
      return;
    }
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setQuantity(1);
      setQtyError('');
      return;
    }
    if (parsed > stockMeta.available) {
      setQuantity(stockMeta.available);
      setQtyError(`Only ${stockMeta.available} units are available.`);
      return;
    }
    setQuantity(parsed);
    setQtyError('');
  };

  const handleStep = (delta) => {
    const curr = typeof quantity === 'number' ? quantity : 1;
    const next = curr + delta;
    if (next < 1) return;
    if (next > stockMeta.available) {
      setQtyError(`Only ${stockMeta.available} units are available.`);
      return;
    }
    setQuantity(next);
    setQtyError('');
  };

  const handleAddToCart = async (redirectToCheckout = false) => {
    if (outOfStock) return;
    if (!isAuthenticated) {
      toast.info('Please sign in to continue.');
      navigate('/login');
      return;
    }

    const qty = typeof quantity === 'number' && quantity >= 1 ? quantity : 1;
    if (qty > stockMeta.available) {
      setQtyError(`Only ${stockMeta.available} units are available.`);
      return;
    }
    if (alreadyInCart + qty > stockMeta.available) {
      const remaining = Math.max(0, stockMeta.available - alreadyInCart);
      setQtyError(
        remaining > 0
          ? `You already have ${alreadyInCart} in your cart. You can add up to ${remaining} more.`
          : `You already have the maximum available stock (${stockMeta.available}) in your cart.`
      );
      return;
    }

    setSubmitting(true);
    const res = await addToCart(product.id, qty);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
      return;
    }

    if (redirectToCheckout) {
      navigate('/checkout');
    } else {
      toast.success(`${product.name} added to cart`, { autoClose: 2000 });
      setIsCartOpen(true);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Navbar onOpenCart={() => setIsCartOpen(true)} />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 flex-grow">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link to="/" className="hover:text-gray-900">Home</Link>
          <span>/</span>
          <Link to="/home" className="hover:text-gray-900">Shop</Link>
          {product.category?.name && (
            <>
              <span>/</span>
              <Link
                to={`/home?category=${encodeURIComponent(product.category.name)}`}
                className="hover:text-gray-900"
              >
                {product.category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-gray-900 font-medium truncate">{product.name}</span>
        </nav>

        {/* Product Main Card */}
        <div className="bg-white border border-gray-200 rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left: Product Image */}
          <div className="lg:col-span-6">
            <div className="aspect-square bg-white border border-gray-200 rounded-lg flex items-center justify-center overflow-hidden relative">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={product.name}
                  className={`w-full h-full object-contain p-8 ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                />
              ) : (
                <span className="text-sm text-gray-400">No image available</span>
              )}
              {discountPct > 0 && !outOfStock && (
                <span className="absolute top-4 left-4 px-2.5 py-1 text-xs font-semibold bg-emerald-600 text-white rounded">
                  Save {discountPct}%
                </span>
              )}
            </div>
          </div>

          {/* Right: Details & Purchase Controls */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-700 rounded border border-gray-200">
                {product.category?.name || 'General'}
              </span>
              {product.sku && (
                <span className="text-xs text-gray-400 font-mono">SKU: {product.sku}</span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
              {product.name}
            </h1>

            {/* Pricing */}
            <div className="mt-4 pb-5 border-b border-gray-100">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold text-gray-900">{formatPrice(product.price)}</span>
                {discountPct > 0 && (
                  <>
                    <span className="text-base text-gray-400 line-through">
                      {formatPrice(product.original_price)}
                    </span>
                    <span className="text-sm font-semibold text-emerald-700">
                      {discountPct}% off
                    </span>
                  </>
                )}
              </div>

              {/* Stock Status */}
              <div className="mt-3 flex items-center gap-3">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold border ${stockMeta.badgeClass}`}
                >
                  {stockMeta.label}
                </span>
                {!outOfStock && alreadyInCart > 0 && (
                  <span className="text-xs text-gray-500">
                    ({alreadyInCart} already in your cart)
                  </span>
                )}
              </div>
            </div>

            {/* Quantity & Actions */}
            <div className="py-5 border-b border-gray-100">
              <label htmlFor="detail-qty" className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                Quantity
              </label>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-gray-300 rounded-md h-10 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    disabled={outOfStock || quantity <= 1}
                    aria-label="Decrease quantity"
                    className="w-10 h-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-700 disabled:text-gray-300 disabled:cursor-not-allowed cursor-pointer"
                  >
                    &minus;
                  </button>
                  <input
                    id="detail-qty"
                    type="number"
                    min={1}
                    max={stockMeta.available || 1}
                    disabled={outOfStock}
                    value={outOfStock ? 0 : quantity}
                    onChange={(e) => handleQtyChange(e.target.value)}
                    className="w-14 h-full text-center text-sm font-semibold text-gray-900 border-l border-r border-gray-200 focus:outline-none disabled:bg-gray-50"
                  />
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    disabled={outOfStock || Number(quantity) >= stockMeta.available}
                    aria-label="Increase quantity"
                    className="w-10 h-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-700 disabled:text-gray-300 disabled:cursor-not-allowed cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {!outOfStock && (
                  <span className="text-xs text-gray-500">
                    Max available: {stockMeta.available}
                  </span>
                )}
              </div>

              {qtyError && (
                <p className="mt-2 text-xs font-medium text-red-600">{qtyError}</p>
              )}

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={outOfStock || submitting || (isAuthenticated && maxSelectable <= 0)}
                  onClick={() => handleAddToCart(false)}
                  className="h-11 px-6 rounded-md text-sm font-semibold bg-gray-900 text-white hover:bg-black disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {outOfStock ? 'Out of Stock' : submitting ? 'Adding...' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  disabled={outOfStock || submitting || (isAuthenticated && maxSelectable <= 0)}
                  onClick={() => handleAddToCart(true)}
                  className="h-11 px-6 rounded-md text-sm font-semibold border border-gray-900 text-gray-900 hover:bg-gray-100 disabled:border-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Description */}
            <div className="pt-5">
              <h2 className="text-sm font-semibold text-gray-900 mb-2">Product Description</h2>
              <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3 pt-5 border-t border-gray-100 text-xs text-gray-600">
                <div className="p-3 bg-gray-50 rounded border border-gray-100">
                  <p className="font-semibold text-gray-900">Verified Stock</p>
                  <p className="mt-0.5 text-gray-500">Reserved atomically at checkout</p>
                </div>
                <div className="p-3 bg-gray-50 rounded border border-gray-100">
                  <p className="font-semibold text-gray-900">Stripe Protected</p>
                  <p className="mt-0.5 text-gray-500">Encrypted card payment</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Related Products</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
};

export default ProductDetail;
