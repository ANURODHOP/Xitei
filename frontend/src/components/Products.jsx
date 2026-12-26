import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import ProductCard from './ProductCard';
import CartSidebar from '../Utilites/CartSidebar';
import { API_URL } from '../utils/api';

const PAGE_SIZE = 12;

const PRICE_PRESETS = [
  { label: 'All Prices', min: '', max: '' },
  { label: 'Under $1.00', min: '', max: '1' },
  { label: '$1.00 – $3.00', min: '1', max: '3' },
  { label: '$3.00 & Above', min: '3', max: '' },
];

const Products = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const searchTerm = searchParams.get('search') || '';
  const selectedCategory = searchParams.get('category') || 'All';
  const sortBy = searchParams.get('sort') || 'featured';
  const inStockOnly = searchParams.get('in_stock') === 'true';
  const discountedOnly = searchParams.get('discounted') === 'true';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';

  const [draftMin, setDraftMin] = useState(minPrice);
  const [draftMax, setDraftMax] = useState(maxPrice);

  useEffect(() => {
    setDraftMin(minPrice);
    setDraftMax(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    axios
      .get(`${API_URL}/api/products/categories/`)
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {};
        if (searchTerm.trim()) params.search = searchTerm.trim();
        if (selectedCategory && selectedCategory !== 'All') params.category = selectedCategory;
        if (sortBy) params.sort = sortBy;
        if (inStockOnly) params.in_stock = 'true';
        if (discountedOnly) params.discounted = 'true';
        if (minPrice !== '') params.min_price = minPrice;
        if (maxPrice !== '') params.max_price = maxPrice;

        const res = await axios.get(`${API_URL}/api/products/`, { params });
        if (!active) return;
        setProducts(Array.isArray(res.data) ? res.data : []);
        setPage(1);
      } catch (err) {
        if (!active) return;
        setError('Unable to load products right now. Please try again.');
        console.error('Error fetching products:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProducts();
    return () => {
      active = false;
    };
  }, [searchTerm, selectedCategory, sortBy, inStockOnly, discountedOnly, minPrice, maxPrice]);

  const updateParam = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === 'All' || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    setSearchParams(next);
  };

  const applyCustomPrice = (e) => {
    e.preventDefault();
    updateParam({ min_price: draftMin.trim(), max_price: draftMax.trim() });
  };

  const handleResetFilters = () => {
    setDraftMin('');
    setDraftMax('');
    setSearchParams({});
  };

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const paginatedProducts = products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const hasActiveFilters = Boolean(
    searchTerm || selectedCategory !== 'All' || inStockOnly || discountedOnly || minPrice !== '' || maxPrice !== ''
  );

  const filterSidebarContent = (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">Filters</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Categories */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Category</h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => updateParam({ category: 'All' })}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-sm transition-colors cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-blue-50 text-blue-800 font-bold'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span>All Categories</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam({ category: cat.name })}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-sm transition-colors cursor-pointer ${
                selectedCategory.toLowerCase() === cat.name.toLowerCase()
                  ? 'bg-blue-50 text-blue-800 font-bold'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-xs text-slate-400">{cat.product_count ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price Filter */}
      <div className="pt-4 border-t border-slate-200">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5">Price Range</h3>
        <div className="space-y-1 mb-3">
          {PRICE_PRESETS.map((preset) => {
            const active = minPrice === preset.min && maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateParam({ min_price: preset.min, max_price: preset.max })}
                className={`w-full text-left px-2.5 py-1.5 rounded text-sm transition-colors cursor-pointer ${
                  active ? 'bg-blue-50 text-blue-800 font-bold' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={applyCustomPrice} className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={draftMin}
            onChange={(e) => setDraftMin(e.target.value)}
            placeholder="Min $"
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
          <span className="text-slate-400 text-xs">&ndash;</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={draftMax}
            onChange={(e) => setDraftMax(e.target.value)}
            placeholder="Max $"
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
          <button
            type="submit"
            className="px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded shrink-0 cursor-pointer"
          >
            Go
          </button>
        </form>
      </div>

      {/* Availability */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Availability &amp; Deals</h3>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => updateParam({ in_stock: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
          />
          <span>Exclude Out of Stock</span>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={discountedOnly}
            onChange={(e) => updateParam({ discounted: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-600"
          />
          <span>Special Offers Only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar
        searchTerm={searchTerm}
        onSearchChange={(val) => updateParam({ search: val })}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-5 flex-grow">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Desktop Left Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white border border-slate-200 rounded-md p-5 sticky top-32 shadow-xs">
            {filterSidebarContent}
          </aside>

          {/* Right Product Results Area */}
          <div className="lg:col-span-9 min-w-0 space-y-4">
            {/* Top Results & Sort Bar */}
            <div className="bg-white border border-slate-200 rounded-md p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">
                  {selectedCategory !== 'All' ? selectedCategory : 'Shop Catalog'}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {loading
                    ? 'Searching catalog...'
                    : `Showing ${products.length} ${products.length === 1 ? 'product' : 'products'}${
                        searchTerm ? ` for "${searchTerm}"` : ''
                      }`}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((o) => !o)}
                  className="lg:hidden px-3 py-2 text-xs font-bold border border-slate-300 rounded bg-white text-slate-800 hover:bg-slate-50"
                >
                  {mobileFiltersOpen ? 'Hide Filters' : 'Filters'}
                </button>

                <select
                  value={sortBy}
                  onChange={(e) => updateParam({ sort: e.target.value })}
                  aria-label="Sort products"
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="popular">Sort: Best Sellers</option>
                  <option value="newest">Sort: Newest Arrivals</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {/* Mobile Filter Drawer */}
            {mobileFiltersOpen && (
              <div className="lg:hidden bg-white border border-slate-200 rounded-md p-4 shadow-xs">
                {filterSidebarContent}
              </div>
            )}

            {/* Mobile Quick Aisle & Deal Chips */}
            <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar touch-pan-x">
              <button
                type="button"
                onClick={() => updateParam({ category: 'All' })}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 cursor-pointer ${
                  selectedCategory === 'All'
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                All Aisles
              </button>
              <button
                type="button"
                onClick={() => updateParam({ discounted: !discountedOnly })}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 cursor-pointer ${
                  discountedOnly
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-white text-orange-700 border-orange-200'
                }`}
              >
                Offers
              </button>
              <button
                type="button"
                onClick={() => updateParam({ in_stock: !inStockOnly })}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 cursor-pointer ${
                  inStockOnly
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                In Stock
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => updateParam({ category: cat.name })}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border shrink-0 cursor-pointer ${
                    selectedCategory === cat.name
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Active Filter Chips */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {selectedCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => updateParam({ category: 'All' })}
                    className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded font-semibold cursor-pointer"
                  >
                    Category: {selectedCategory} &times;
                  </button>
                )}
                {discountedOnly && (
                  <button
                    type="button"
                    onClick={() => updateParam({ discounted: false })}
                    className="px-2.5 py-1 bg-orange-50 border border-orange-200 text-orange-800 rounded font-semibold cursor-pointer"
                  >
                    Special Offers &times;
                  </button>
                )}
                {(minPrice !== '' || maxPrice !== '') && (
                  <button
                    type="button"
                    onClick={() => updateParam({ min_price: '', max_price: '' })}
                    className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded font-semibold cursor-pointer"
                  >
                    Price: {minPrice || '0'} – {maxPrice || 'Any'} &times;
                  </button>
                )}
                {inStockOnly && (
                  <button
                    type="button"
                    onClick={() => updateParam({ in_stock: false })}
                    className="px-2.5 py-1 bg-blue-50 border border-blue-200 text-blue-800 rounded font-semibold cursor-pointer"
                  >
                    In Stock Only &times;
                  </button>
                )}
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-md p-4 text-sm">
                {error}
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <div key={n} className="bg-white border border-slate-200 rounded-lg p-3 animate-pulse">
                    <div className="aspect-square bg-slate-100 rounded mb-3" />
                    <div className="h-3 w-1/3 bg-slate-100 rounded mb-2" />
                    <div className="h-4 w-4/5 bg-slate-100 rounded mb-3" />
                    <div className="h-8 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : paginatedProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-md p-12 text-center">
                <h2 className="text-lg font-bold text-slate-900">No matching products found</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Try clearing one or more filters or adjusting your search query.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                  {paginatedProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-3">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => {
                        setPage((p) => p - 1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3.5 py-1.5 text-xs font-bold border border-slate-300 bg-white rounded disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-semibold text-slate-600 px-2">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => {
                        setPage((p) => p + 1);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-3.5 py-1.5 text-xs font-bold border border-slate-300 bg-white rounded disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
};

export default Products;
