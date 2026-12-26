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
import { useWishlist } from '../context/WishlistContext';
import { API_URL, formatPrice, getDiscountPercent, getImageUrl, getStockMeta } from '../utils/api';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart, getItemQuantity } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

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
        const all = Array.isArray(allRes.data) ? allRes.data : [];
        const sameCat = all.filter((p) => p.id !== res.data.id && p.category?.id === res.data.category?.id);
        const fallback = all.filter((p) => p.id !== res.data.id);
        setRelated((sameCat.length > 0 ? sameCat : fallback).slice(0, 4));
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
      <div className="min-h-screen flex flex-col bg-slate-100">
        <Navbar />
        <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 flex-grow">
          <div className="bg-white border border-slate-200 rounded-md p-8 grid grid-cols-1 lg:grid-cols-2 gap-10 animate-pulse">
            <div className="aspect-square bg-slate-100 rounded" />
            <div className="space-y-4">
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-8 w-3/4 bg-slate-100 rounded" />
              <div className="h-7 w-32 bg-slate-100 rounded" />
              <div className="h-24 w-full bg-slate-100 rounded" />
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-100">
        <Navbar />
        <main className="max-w-3xl mx-auto w-full px-4 py-16 flex-grow text-center">
          <div className="bg-white border border-slate-200 rounded-md p-10">
            <h1 className="text-xl font-bold text-slate-900">Product Unavailable</h1>
            <p className="text-sm text-slate-500 mt-2">{error || 'We could not find that product.'}</p>
            <Link
              to="/home"
              className="inline-block mt-6 px-6 py-2.5 bg-blue-700 text-white text-sm font-bold rounded hover:bg-blue-800"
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
  const saved = isAuthenticated && isWishlisted(product.id);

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
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar onOpenCart={() => setIsCartOpen(true)} />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-grow">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 mb-4">
          <Link to="/" className="hover:text-blue-700 font-medium">Home</Link>
          <span>/</span>
          <Link to="/home" className="hover:text-blue-700 font-medium">Shop</Link>
          {product.category?.name && (
            <>
              <span>/</span>
              <Link
                to={`/home?category=${encodeURIComponent(product.category.name)}`}
                className="hover:text-blue-700 font-medium"
              >
                {product.category.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-slate-900 font-semibold truncate">{product.name}</span>
        </nav>

        {/* Main 2-Column Commercial Showcase */}
        <div className="bg-white border border-slate-200 rounded-md p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 shadow-xs">
          {/* Left: Product Gallery */}
          <div className="lg:col-span-5">
            <div className="aspect-square bg-white border border-slate-200 rounded-md flex items-center justify-center overflow-hidden relative">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={product.name}
                  className={`w-full h-full object-contain p-6 hover:scale-105 transition-transform duration-300 ${
                    outOfStock ? 'opacity-50 grayscale' : ''
                  }`}
                />
              ) : (
                <span className="text-sm text-slate-400">No image available</span>
              )}
              {discountPct > 0 && !outOfStock && (
                <span className="absolute top-3.5 left-3.5 px-2.5 py-1 text-xs font-bold bg-orange-600 text-white rounded-sm">
                  {discountPct}% OFF
                </span>
              )}
            </div>
          </div>

          {/* Right: Purchase & Spec Column */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 text-xs font-bold bg-blue-50 text-blue-700 rounded border border-blue-200">
                  {product.category?.name || 'General'}
                </span>
                {product.sku && (
                  <span className="text-xs text-slate-400 font-mono">SKU: {product.sku}</span>
                )}
              </div>

              <button
                type="button"
                onClick={async () => {
                  const res = await toggleWishlist(product.id);
                  if (res?.unauthenticated) navigate('/login');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                  saved
                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:text-orange-600'
                }`}
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill={saved ? 'currentColor' : 'none'}
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
                {saved ? 'Saved in Wishlist' : 'Add to Wishlist'}
              </button>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {product.name}
            </h1>

            {/* Pricing & Availability */}
            <div className="mt-4 pb-5 border-b border-slate-200">
              <div className="flex items-baseline flex-wrap gap-3">
                <span className="text-3xl font-extrabold text-slate-900">{formatPrice(product.price)}</span>
                {discountPct > 0 && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      {formatPrice(product.original_price)}
                    </span>
                    <span className="text-sm font-bold text-emerald-700">Save {discountPct}%</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Inclusive of all taxes &bull; Packed in ~{product.prep_time_minutes || 3} mins &bull; Est. 20–30 min local dispatch
              </p>

              <div className="mt-3 flex items-center gap-3">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-bold border ${
                    stockMeta.status === 'out_of_stock'
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : stockMeta.status === 'low_stock'
                      ? 'bg-orange-50 text-orange-700 border-orange-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {stockMeta.label}
                </span>
                {!outOfStock && alreadyInCart > 0 && (
                  <span className="text-xs font-medium text-blue-700">
                    ({alreadyInCart} currently in your cart)
                  </span>
                )}
              </div>
            </div>

            {/* Quantity & Commercial CTAs */}
            <div className="py-5 border-b border-slate-200">
              <label htmlFor="detail-qty" className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Select Quantity
              </label>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-slate-300 rounded h-10 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    disabled={outOfStock || quantity <= 1}
                    aria-label="Decrease quantity"
                    className="w-10 h-full flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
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
                    className="w-14 h-full text-center text-sm font-bold text-slate-900 border-l border-r border-slate-200 focus:outline-none disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    disabled={outOfStock || Number(quantity) >= stockMeta.available}
                    aria-label="Increase quantity"
                    className="w-10 h-full flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {!outOfStock && (
                  <span className="text-xs text-slate-500">
                    Available units: <strong className="text-slate-800">{stockMeta.available}</strong>
                  </span>
                )}
              </div>

              {qtyError && <p className="mt-2 text-xs font-semibold text-red-600">{qtyError}</p>}

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={outOfStock || submitting || (isAuthenticated && maxSelectable <= 0)}
                  onClick={() => handleAddToCart(false)}
                  className="h-11 px-4 sm:px-6 rounded-lg text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
                >
                  {outOfStock ? 'Out of Stock' : submitting ? 'Adding...' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  disabled={outOfStock || submitting || (isAuthenticated && maxSelectable <= 0)}
                  onClick={() => handleAddToCart(true)}
                  className="h-11 px-4 sm:px-6 rounded-lg text-sm font-bold bg-orange-500 hover:bg-orange-600 text-white disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Description & Details Table */}
            <div className="pt-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2">
                  Product Description
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <p className="text-slate-500">Category</p>
                  <p className="font-bold text-slate-900 mt-0.5">{product.category?.name || 'General'}</p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <p className="text-slate-500">Product SKU</p>
                  <p className="font-mono font-bold text-slate-900 mt-0.5">{product.sku || 'N/A'}</p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                  <p className="text-slate-500">Payment Security</p>
                  <p className="font-bold text-blue-700 mt-0.5">256-bit Stripe Checkout</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products Shelf */}
        {related.length > 0 && (
          <section className="mt-6 bg-white border border-slate-200 rounded-md p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <h2 className="text-lg font-extrabold text-slate-900">Customers Also Viewed</h2>
              <Link to="/home" className="text-xs font-bold text-blue-700 hover:underline">
                View Catalog &rarr;
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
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
