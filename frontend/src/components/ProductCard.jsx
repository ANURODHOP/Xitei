import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, getDiscountPercent, getImageUrl, getStockMeta } from '../utils/api';

const ProductCard = ({ product }) => {
  const { isAuthenticated } = useAuth();
  const { addToCart, updateQuantity, removeItem, getItemQuantity, getCartItemByProductId } = useCart();
  const navigate = useNavigate();

  const imgSrc = getImageUrl(product.image);
  const stockMeta = getStockMeta(product);
  const outOfStock = stockMeta.status === 'out_of_stock';
  const quantityInCart = isAuthenticated ? getItemQuantity(product.id) : 0;
  const discountPct = getDiscountPercent(product.price, product.original_price);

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

  return (
    <div className="group bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col hover:border-gray-300 hover:shadow-sm transition-all">
      <Link to={`/products/${product.id}`} className="relative aspect-square bg-white border-b border-gray-100 block overflow-hidden">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={product.name}
            loading="lazy"
            className={`w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-[1.03] ${
              outOfStock ? 'opacity-50 grayscale' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full bg-gray-50 flex items-center justify-center text-xs text-gray-400">
            No image available
          </div>
        )}

        {discountPct > 0 && !outOfStock && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-semibold bg-emerald-600 text-white rounded">
            {discountPct}% OFF
          </span>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-grow">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500 truncate">
            {product.category?.name || 'General'}
          </span>
          <span className={`text-[11px] font-semibold ${stockMeta.textClass}`}>
            {stockMeta.label}
          </span>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="text-sm font-medium text-gray-900 hover:text-gray-700 line-clamp-2 min-h-[2.5rem] mb-2"
        >
          {product.name}
        </Link>

        <div className="mt-auto">
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-lg font-bold text-gray-900">{formatPrice(product.price)}</span>
            {discountPct > 0 && (
              <span className="text-xs text-gray-400 line-through">{formatPrice(product.original_price)}</span>
            )}
          </div>

          {quantityInCart > 0 ? (
            <div className="flex items-center justify-between border border-gray-300 rounded-md h-9 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label={`Decrease ${product.name} quantity`}
                className="w-10 h-full flex items-center justify-center bg-gray-50 hover:bg-gray-100 text-gray-700 font-medium transition-colors cursor-pointer"
              >
                &minus;
              </button>
              <span className="text-sm font-semibold text-gray-900">{quantityInCart}</span>
              <button
                type="button"
                onClick={() => handleStep(1)}
                disabled={quantityInCart >= stockMeta.available}
                aria-label={`Increase ${product.name} quantity`}
                className={`w-10 h-full flex items-center justify-center font-medium transition-colors ${
                  quantityInCart >= stockMeta.available
                    ? 'bg-gray-100 text-gray-300 cursor-not-allowed'
                    : 'bg-gray-50 hover:bg-gray-100 text-gray-700 cursor-pointer'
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
              className={`w-full h-9 rounded-md text-sm font-medium transition-colors ${
                outOfStock
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-gray-900 hover:bg-black text-white cursor-pointer'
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
