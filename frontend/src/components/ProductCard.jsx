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
      toast.success(`${product.name} added to cart`, { autoClose: 1800 });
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
    <div className="group bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col hover:shadow-md hover:border-blue-300 transition-all duration-200">
      <div className="relative aspect-[4/3] bg-white border-b border-slate-100 overflow-hidden">
        <Link to={`/products/${product.id}`} className="block w-full h-full">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={product.name}
              decoding="async"
              className={`w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-105 ${
                outOfStock ? 'opacity-50 grayscale' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full bg-slate-50 flex items-center justify-center text-xs text-slate-400">
              No image available
            </div>
          )}
        </Link>

        {/* Top-left Discount / Featured Tag */}
        {discountPct > 0 && !outOfStock ? (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-bold bg-orange-600 text-white rounded-sm shadow-xs">
            {discountPct}% OFF
          </span>
        ) : product.is_featured && !outOfStock ? (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-bold bg-blue-700 text-white rounded-sm shadow-xs">
            Featured
          </span>
        ) : null}

        {/* Top-right Wishlist Heart */}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 p-1.5 rounded-full border bg-white/95 transition-colors cursor-pointer ${
            saved
              ? 'text-orange-600 border-orange-200'
              : 'text-slate-400 border-slate-200 hover:text-orange-600 hover:border-orange-200'
          }`}
        >
          <svg
            className="h-4 w-4"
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
      </div>

      <div className="p-3.5 sm:p-4 flex flex-col flex-grow">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-blue-700 truncate">
            {product.category?.name || 'General'}
          </span>
          <span
            className={`text-[11px] font-semibold shrink-0 ${
              stockMeta.status === 'out_of_stock'
                ? 'text-red-600'
                : stockMeta.status === 'low_stock'
                ? 'text-orange-600'
                : 'text-emerald-700'
            }`}
          >
            {stockMeta.label}
          </span>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="text-sm font-semibold text-slate-900 hover:text-blue-700 line-clamp-2 min-h-[2.5rem] mb-2 transition-colors"
        >
          {product.name}
        </Link>

        <div className="mt-auto">
          <div className="flex items-baseline flex-wrap gap-2 mb-3">
            <span className="text-lg font-extrabold text-slate-900">{formatPrice(product.price)}</span>
            {discountPct > 0 && (
              <>
                <span className="text-xs text-slate-400 line-through">{formatPrice(product.original_price)}</span>
                <span className="text-xs font-bold text-emerald-700">{discountPct}% off</span>
              </>
            )}
          </div>

          {quantityInCart > 0 ? (
            <div className="flex items-center justify-between border border-blue-700 rounded bg-blue-50/40 h-9 overflow-hidden">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label={`Decrease ${product.name} quantity`}
                className="w-10 h-full flex items-center justify-center bg-blue-700 hover:bg-blue-800 text-white font-bold transition-colors cursor-pointer"
              >
                &minus;
              </button>
              <span className="text-sm font-bold text-slate-900">{quantityInCart} in cart</span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={quantityInCart >= stockMeta.available}
                aria-label={`Increase ${product.name} quantity`}
                className={`w-10 h-full flex items-center justify-center font-bold transition-colors ${
                  quantityInCart >= stockMeta.available
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-blue-700 hover:bg-blue-800 text-white cursor-pointer'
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
              className={`w-full h-9 rounded text-sm font-bold transition-colors ${
                outOfStock
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  : 'bg-amber-400 hover:bg-amber-500 text-slate-900 cursor-pointer shadow-xs'
              }`}
            >
              {outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
