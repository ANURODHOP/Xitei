import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { formatPrice, getDiscountPercent, getImageUrl, getStockMeta } from '../utils/api';

const ProductCard = ({ product }) => {
  const { isAuthenticated } = useAuth();
  const { addToCart, updateQuantity, removeItem, getItemQuantity, getCartItemByProductId } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const navigate = useNavigate();

  const imgSrc = getImageUrl(product.image);
  const stockMeta = getStockMeta(product);
  const outOfStock = stockMeta.status === 'out_of_stock';
  const quantityInCart = isAuthenticated ? getItemQuantity(product.id) : 0;
  const discountPct = getDiscountPercent(product.price, product.original_price);
  const saved = isAuthenticated && isWishlisted(product.id);
  const etaMins = Math.max(15, Math.min(30, 18 + Number(product.prep_time_minutes || 3)));

  const handleAdd = async () => {
    if (outOfStock) return;
    if (!isAuthenticated) {
      toast.info('Please sign in to add items to your cart.', { autoClose: 2500 });
      navigate('/login');
      return;
    }
    const res = await addToCart(product.id, 1);
    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(`${product.name} added to cart`, { autoClose: 1500 });
    }
  };

  const handleStep = async (delta) => {
    const cartItem = getCartItemByProductId(product.id);
    if (!cartItem) return;
    const nextQty = cartItem.quantity + delta;
    if (nextQty <= 0) {
      await removeItem(cartItem.id);
      return;
    }
    if (nextQty > stockMeta.available) {
      toast.error(`Only ${stockMeta.available} units are available.`);
      return;
    }
    const res = await updateQuantity(cartItem.id, nextQty);
    if (!res.success) {
      toast.error(res.error);
    }
  };

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const res = await toggleWishlist(product.id);
    if (res?.unauthenticated) {
      navigate('/login');
    }
  };

  return (
    <article className="group bg-white border border-slate-200/90 rounded-lg overflow-hidden flex flex-col hover:shadow-md hover:border-blue-300 transition-all duration-200 h-full">
      <div className="relative aspect-square sm:aspect-[4/3] bg-white border-b border-slate-100 overflow-hidden">
        <Link to={`/products/${product.id}`} className="block w-full h-full">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={product.name}
              decoding="async"
              className={`w-full h-full object-contain p-2.5 sm:p-4 transition-transform duration-300 group-hover:scale-105 ${
                outOfStock ? 'opacity-50 grayscale' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full bg-slate-50 flex items-center justify-center text-[11px] text-slate-400">
              No image
            </div>
          )}
        </Link>

        {/* Top-left Discount / Featured Pill */}
        {discountPct > 0 && !outOfStock ? (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-extrabold bg-orange-600 text-white rounded shadow-xs tracking-tight">
            {discountPct}% OFF
          </span>
        ) : product.is_featured && !outOfStock ? (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold bg-blue-700 text-white rounded shadow-xs">
            Featured
          </span>
        ) : null}

        {/* Top-right Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2 right-2 p-1.5 rounded-full border bg-white/95 shadow-2xs transition-colors cursor-pointer ${
            saved
              ? 'text-orange-600 border-orange-200'
              : 'text-slate-400 border-slate-200 hover:text-orange-600 hover:border-orange-200'
          }`}
        >
          <svg
            className="h-3.5 w-3.5 sm:h-4 sm:w-4"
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
        </button>

        {/* Bottom-left Quick Delivery / Stock Pill */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1">
          {outOfStock ? (
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded">
              Out of Stock
            </span>
          ) : stockMeta.status === 'low_stock' ? (
            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200 rounded">
              {stockMeta.label}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold bg-slate-900/5 text-slate-700 border border-slate-200/80 rounded backdrop-blur-[2px]">
              <svg className="h-2.5 w-2.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2" />
              </svg>
              {etaMins} min
            </span>
          )}
        </div>
      </div>

      <div className="p-2.5 sm:p-3.5 flex flex-col flex-grow">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-700 truncate mb-0.5">
          {product.category?.name || 'Essential'}
        </span>

        <Link
          to={`/products/${product.id}`}
          className="text-[13px] sm:text-sm font-semibold text-slate-900 hover:text-blue-700 line-clamp-2 leading-snug min-h-[2.25rem] sm:min-h-[2.5rem] mb-2 transition-colors"
        >
          {product.name}
        </Link>

        {/* Zepto / Flipkart compact price + ADD row */}
        <div className="mt-auto pt-1 flex items-end justify-between gap-2">
          <div className="min-w-0 leading-tight">
            <span className="block text-[15px] sm:text-lg font-extrabold text-slate-900">
              {formatPrice(product.price)}
            </span>
            {discountPct > 0 ? (
              <span className="block text-[11px] text-slate-400 line-through">
                {formatPrice(product.original_price)}
              </span>
            ) : (
              <span className="block text-[10px] font-medium text-emerald-700">
                {outOfStock ? 'Unavailable' : 'In Stock'}
              </span>
            )}
          </div>

          {quantityInCart > 0 ? (
            <div className="flex items-center rounded-md bg-emerald-600 text-white h-8 sm:h-9 overflow-hidden shadow-xs shrink-0">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label={`Decrease ${product.name} quantity`}
                className="w-7 sm:w-8 h-full flex items-center justify-center hover:bg-emerald-700 font-bold text-sm transition-colors cursor-pointer"
              >
                &minus;
              </button>
              <span className="min-w-[20px] sm:min-w-[24px] text-center text-xs sm:text-sm font-extrabold">
                {quantityInCart}
              </span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={quantityInCart >= stockMeta.available}
                aria-label={`Increase ${product.name} quantity`}
                className={`w-7 sm:w-8 h-full flex items-center justify-center font-bold text-sm transition-colors ${
                  quantityInCart >= stockMeta.available
                    ? 'bg-emerald-700/60 text-emerald-200 cursor-not-allowed'
                    : 'hover:bg-emerald-700 cursor-pointer'
                }`}
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock}
              className={`h-8 sm:h-9 px-3 sm:px-4 rounded-md text-xs sm:text-[13px] font-extrabold tracking-wide transition-colors shrink-0 ${
                outOfStock
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-white border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer'
              }`}
            >
              {outOfStock ? 'SOLD' : 'ADD'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
