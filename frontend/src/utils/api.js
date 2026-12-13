export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export function getImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const normalized = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
  return `${API_URL}${normalized}`;
}

export function formatPrice(value) {
  const num = Number(value);
  if (Number.isNaN(num)) return '$0.00';
  return `$${num.toFixed(2)}`;
}

export function getAvailableStock(product) {
  if (!product) return 0;
  if (typeof product.available_stock === 'number') {
    return Math.max(0, product.available_stock);
  }
  return Math.max(0, Number(product.stocks || 0));
}

export function getStockMeta(product) {
  const available = getAvailableStock(product);
  const threshold = Number(product?.low_stock_threshold ?? 5);

  if (available <= 0) {
    return {
      status: 'out_of_stock',
      label: 'Out of Stock',
      available: 0,
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      textClass: 'text-red-600',
    };
  }
  if (available <= threshold) {
    return {
      status: 'low_stock',
      label: `Only ${available} left`,
      available,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      textClass: 'text-amber-700',
    };
  }
  return {
    status: 'in_stock',
    label: 'In Stock',
    available,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    textClass: 'text-emerald-700',
  };
}

export function getDiscountPercent(price, originalPrice) {
  const curr = Number(price);
  const orig = Number(originalPrice);
  if (!orig || orig <= curr || curr <= 0) return 0;
  return Math.round(((orig - curr) / orig) * 100);
}

export function getAuthHeaders() {
  const token = localStorage.getItem('access_token') || localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
