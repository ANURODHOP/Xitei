import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import ProductCard from './ProductCard';
import ProductCarousel from './ProductCarousel';
import CategoryIcon from './CategoryIcon';
import PlateViewer3D from './PlateViewer3D';
import CartSidebar from '../Utilites/CartSidebar';
import { API_URL, formatPrice, getDiscountPercent, getImageUrl } from '../utils/api';

const ASSURANCE_ITEMS = [
  {
    title: 'Est. 20–30 Min Dispatch',
    subtitle: 'Packed fast at our local Xitei hub',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    title: 'Real-Time Shelf Stock',
    subtitle: 'Live availability on every item',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    title: 'Live Order Tracking Map',
    subtitle: 'Follow rider updates on OpenStreetMap',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0zM19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    ),
  },
  {
    title: 'Stripe-Secured Payments',
    subtitle: '256-bit encrypted card checkout',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
    ),
  },
];

const QUICK_CHIPS = [
  { label: 'Deals & Combos', to: '/home?discounted=true', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  { label: 'Under $1.50', to: '/home?max_price=1.5', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { label: 'Dairy & Bread', to: `/home?category=${encodeURIComponent('Dairy & Bakery')}`, cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  { label: 'Cold Drinks', to: `/home?category=${encodeURIComponent('Beverages & Drinks')}`, cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  { label: 'Snacks & Chips', to: `/home?category=${encodeURIComponent('Snacks & Chips')}`, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  { label: 'Best Sellers', to: '/home?sort=popular', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
];

export default function Landing() {
  const [products, setProducts] = useState([]);
  const [popularProducts, setPopularProducts] = useState([]);
  const [newestProducts, setNewestProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const [allRes, popRes, newRes, catRes] = await Promise.all([
          axios.get(`${API_URL}/api/products/`),
          axios.get(`${API_URL}/api/products/`, { params: { sort: 'popular' } }),
          axios.get(`${API_URL}/api/products/`, { params: { sort: 'newest' } }),
          axios.get(`${API_URL}/api/products/categories/`),
        ]);
        if (!active) return;
        setProducts(Array.isArray(allRes.data) ? allRes.data : []);
        setPopularProducts(Array.isArray(popRes.data) ? popRes.data : []);
        setNewestProducts(Array.isArray(newRes.data) ? newRes.data : []);
        setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      } catch (err) {
        console.error('Failed to load catalog on landing:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const slides = useMemo(() => {
    const firstWithImage = products.find((p) => p.image) || products[0];
    const drinkOrJuice =
      products.find((p) => (p.name || '').toLowerCase().includes('orange juice')) ||
      products.find((p) => (p.category?.name || '').toLowerCase().includes('beverage')) ||
      products[1] ||
      firstWithImage;
    const dairyOrSnack =
      products.find((p) => (p.name || '').toLowerCase().includes('cashew')) ||
      products.find((p) => (p.category?.name || '').toLowerCase().includes('dairy')) ||
      products[2] ||
      firstWithImage;

    return [
      {
        id: 'express',
        badge: 'Est. 20–30 Min Express',
        title: 'Groceries, Snacks & Drinks at Your Door Fast',
        subtitle: `Shop ${products.length || 'our'} live-stocked essentials across ${
          categories.length || '7'
        } everyday aisles with instant order tracking.`,
        ctaLabel: 'Shop All Aisles',
        ctaTo: '/home',
        secondaryLabel: 'Special Offers',
        secondaryTo: '/home?discounted=true',
        bgClass: 'bg-blue-800',
        featuredProduct: firstWithImage,
      },
      {
        id: 'fresh-drinks',
        badge: 'Chilled & Ready',
        title: 'Cold Coffee, Fresh Juice & Sparkling Refreshers',
        subtitle: 'Chilled beverages and movie-night snacks packed straight from our local hub.',
        ctaLabel: 'Shop Drinks',
        ctaTo: `/home?category=${encodeURIComponent('Beverages & Drinks')}`,
        secondaryLabel: 'Snacks & Chips',
        secondaryTo: `/home?category=${encodeURIComponent('Snacks & Chips')}`,
        bgClass: 'bg-slate-900',
        featuredProduct: drinkOrJuice,
      },
      {
        id: 'pantry-packs',
        badge: 'Value Multipacks',
        title: 'Save More on Family Packs & Daily Essentials',
        subtitle: 'Cashews, butter, bread, cup noodles, and stationery stocked for everyday convenience.',
        ctaLabel: 'View Value Deals',
        ctaTo: '/home?discounted=true',
        secondaryLabel: 'Dairy & Bakery',
        secondaryTo: `/home?category=${encodeURIComponent('Dairy & Bakery')}`,
        bgClass: 'bg-blue-950',
        featuredProduct: dairyOrSnack,
      },
    ];
  }, [products, categories.length]);

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const slide = slides[activeSlide] || slides[0];

  const featuredProducts = useMemo(() => {
    const flagged = products.filter((p) => p.is_featured);
    return (flagged.length >= 8 ? flagged : products).slice(0, 8);
  }, [products]);

  const discountedProducts = useMemo(
    () => products.filter((p) => getDiscountPercent(p.price, p.original_price) > 0),
    [products]
  );

  const snacksList = useMemo(
    () =>
      products.filter((p) => {
        const cat = (p.category?.name || '').toLowerCase();
        return cat.includes('snack') || cat.includes('chocolate');
      }),
    [products]
  );

  const drinksList = useMemo(
    () =>
      products.filter((p) => (p.category?.name || '').toLowerCase().includes('beverage')),
    [products]
  );

  const dairyAndMealsList = useMemo(
    () =>
      products.filter((p) => {
        const cat = (p.category?.name || '').toLowerCase();
        return cat.includes('dairy') || cat.includes('bakery') || cat.includes('instant');
      }),
    [products]
  );

  const stationeryAndUtilities = useMemo(
    () =>
      products.filter((p) => {
        const cat = (p.category?.name || '').toLowerCase();
        return cat.includes('station') || cat.includes('utilit');
      }),
    [products]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar onOpenCart={() => setIsCartOpen(true)} />

      {/* 1. Compact Zepto-style Quick Aisles Bar */}
      <section className="bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3">
          <div className="flex items-stretch gap-2 sm:gap-2.5 overflow-x-auto pb-0.5 touch-pan-x overscroll-x-contain no-scrollbar">
            <Link
              to="/home"
              className="flex flex-col items-center justify-center min-w-[74px] sm:min-w-[104px] px-2 sm:px-3 py-2 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 transition-colors shrink-0 text-center"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-700 text-white flex items-center justify-center mb-1">
                <CategoryIcon name="all" className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-blue-900 whitespace-nowrap">All Aisles</span>
            </Link>

            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/home?category=${encodeURIComponent(cat.name)}`}
                className="flex flex-col items-center justify-center min-w-[82px] sm:min-w-[114px] px-2 sm:px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50 transition-colors shrink-0 text-center"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 text-blue-700 flex items-center justify-center mb-1">
                  <CategoryIcon name={cat.name} className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-slate-800 whitespace-nowrap">
                  {cat.name.split(' & ')[0]}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Quick-Filter Chips (mobile-first discovery like Zepto/Flipkart) */}
      <div className="max-w-7xl mx-auto w-full px-3 sm:px-6 pt-3 pb-1">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar touch-pan-x pb-0.5">
          {QUICK_CHIPS.map((chip) => (
            <Link
              key={chip.label}
              to={chip.to}
              className={`px-3 py-1 rounded-full border text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity ${chip.cls}`}
            >
              {chip.label}
            </Link>
          ))}
        </div>
      </div>

      {/* 3. Compact Promotional Banner + Lazy 3D Showcase */}
      <section className="max-w-7xl mx-auto w-full px-3 sm:px-6 pt-2.5 pb-2.5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
          <div
            className={`lg:col-span-8 min-w-0 rounded-lg overflow-hidden shadow-sm border border-slate-200 ${slide.bgClass} text-white flex flex-col justify-between transition-colors duration-300`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="p-5 sm:p-7 lg:p-8 grid grid-cols-1 md:grid-cols-12 gap-5 items-center flex-grow">
              <div className="md:col-span-7 space-y-3">
                <span className="inline-block px-2.5 py-0.5 rounded bg-amber-400 text-slate-900 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider">
                  {slide.badge}
                </span>
                <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight text-white">
                  {slide.title}
                </h1>
                <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-lg">
                  {slide.subtitle}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <Link
                    to={slide.ctaTo}
                    className="px-4 sm:px-5 py-2 sm:py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs sm:text-sm rounded-md shadow-xs transition-colors"
                  >
                    {slide.ctaLabel}
                  </Link>
                  <Link
                    to={slide.secondaryTo}
                    className="px-3.5 sm:px-4 py-2 sm:py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm rounded-md border border-white/25 transition-colors"
                  >
                    {slide.secondaryLabel}
                  </Link>
                </div>
              </div>

              <div className="hidden md:flex md:col-span-5 justify-center">
                {slide.featuredProduct ? (
                  <Link
                    to={`/products/${slide.featuredProduct.id}`}
                    className="w-full max-w-[205px] bg-white rounded-lg p-3 shadow-md text-slate-900 hover:scale-[1.02] transition-transform"
                  >
                    <div className="aspect-square bg-slate-50 rounded mb-2 overflow-hidden flex items-center justify-center p-2">
                      {getImageUrl(slide.featuredProduct.image) ? (
                        <img
                          src={getImageUrl(slide.featuredProduct.image)}
                          alt={slide.featuredProduct.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Item</span>
                      )}
                    </div>
                    <p className="text-[10px] font-bold uppercase text-blue-700 truncate">
                      {slide.featuredProduct.category?.name || 'Quick Pick'}
                    </p>
                    <p className="text-xs font-bold text-slate-900 truncate mt-0.5">
                      {slide.featuredProduct.name}
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatPrice(slide.featuredProduct.price)}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-700">Shop &rarr;</span>
                    </div>
                  </Link>
                ) : (
                  <div className="w-full max-w-[205px] aspect-square bg-white/10 rounded-lg animate-pulse" />
                )}
              </div>
            </div>

            <div className="px-5 py-2 bg-black/20 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => setActiveSlide(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlide ? 'w-6 bg-amber-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                  className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 min-w-0 bg-white border border-slate-200 rounded-lg p-3 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                  Interactive Showcase
                </span>
                <h2 className="text-sm font-bold text-slate-900">Snack Platter 3D</h2>
              </div>
              <Link
                to={`/home?category=${encodeURIComponent('Snacks & Chips')}`}
                className="text-xs font-semibold text-blue-700 hover:underline shrink-0"
              >
                Shop Snacks &rarr;
              </Link>
            </div>
            <div className="flex-grow flex items-center justify-center">
              <PlateViewer3D />
            </div>
          </div>
        </div>
      </section>

      {/* 4. Compact Assurance Strip */}
      <section className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-1.5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {ASSURANCE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="bg-white border border-slate-200/90 rounded-lg px-3 py-2.5 flex items-center gap-2.5"
            >
              <div className="w-8 h-8 rounded-md bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  {item.icon}
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-bold text-slate-900 truncate">{item.title}</p>
                <p className="hidden sm:block text-[11px] text-slate-500 truncate">{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Popular Picks 2-Col Mobile / 4-Col Desktop Grid */}
      <section className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-2">
        <div className="bg-white border border-slate-200/90 rounded-lg p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-3 pb-3 mb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-1 h-5 sm:h-6 rounded-full bg-blue-700" />
              <div>
                <h2 className="text-[15px] sm:text-xl font-extrabold text-slate-900">Popular Picks Right Now</h2>
                <p className="text-[11px] sm:text-xs text-slate-500">Fast-moving items ready for 20–30 min delivery</p>
              </div>
            </div>
            <Link
              to="/home?sort=featured"
              className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-[11px] sm:text-xs font-bold rounded-md transition-colors shrink-0"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="border border-slate-200 rounded-lg p-3 animate-pulse">
                  <div className="aspect-square bg-slate-100 rounded mb-2.5" />
                  <div className="h-3 w-1/3 bg-slate-100 rounded mb-2" />
                  <div className="h-4 w-3/4 bg-slate-100 rounded mb-2.5" />
                  <div className="h-8 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">No products available yet.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Quick-Commerce Carousels */}
      {!loading && discountedProducts.length > 0 && (
        <ProductCarousel
          title="Special Offers & Value Packs"
          subtitle="Instant savings & family-size multipacks"
          accentClass="bg-orange-600"
          viewAllTo="/home?discounted=true"
          products={discountedProducts.slice(0, 12)}
          testId="carousel-offers"
        />
      )}

      {!loading && drinksList.length > 0 && (
        <ProductCarousel
          title="Cold Drinks, Juices & Iced Coffee"
          subtitle="Chilled refreshments delivered straight to you"
          accentClass="bg-sky-600"
          viewAllTo={`/home?category=${encodeURIComponent('Beverages & Drinks')}`}
          products={drinksList}
          testId="carousel-drinks"
        />
      )}

      {!loading && snacksList.length > 0 && (
        <ProductCarousel
          title="Snacks, Chips & Chocolates"
          subtitle="Cashews, nachos, popcorn, biscuits & dark cocoa"
          accentClass="bg-amber-500"
          viewAllTo={`/home?category=${encodeURIComponent('Snacks & Chips')}`}
          products={snacksList}
          testId="carousel-snacks"
        />
      )}

      {!loading && dairyAndMealsList.length > 0 && (
        <ProductCarousel
          title="Dairy, Bakery & Instant Meals"
          subtitle="Fresh bread, butter & hot 3-minute noodles"
          accentClass="bg-emerald-600"
          viewAllTo={`/home?category=${encodeURIComponent('Dairy & Bakery')}`}
          products={dairyAndMealsList}
          testId="carousel-dairy"
        />
      )}

      {!loading && popularProducts.length > 0 && (
        <ProductCarousel
          title="Best Sellers"
          subtitle="Most frequently ordered across neighborhoods"
          accentClass="bg-blue-700"
          viewAllTo="/home?sort=popular"
          products={popularProducts.slice(0, 10)}
          testId="carousel-bestsellers"
        />
      )}

      {!loading && stationeryAndUtilities.length > 0 && (
        <ProductCarousel
          title="Stationery & Daily Utilities"
          subtitle="Notebooks, gel pens & AA batteries delivered fast"
          accentClass="bg-slate-800"
          viewAllTo={`/home?category=${encodeURIComponent('Stationery & Supplies')}`}
          products={stationeryAndUtilities}
          testId="carousel-utilities"
        />
      )}

      {!loading && newestProducts.length > 0 && (
        <ProductCarousel
          title="Freshly Stocked Arrivals"
          subtitle="Latest additions on Xitei shelves"
          accentClass="bg-indigo-600"
          viewAllTo="/home?sort=newest"
          products={newestProducts.slice(0, 10)}
          testId="carousel-newest"
        />
      )}

      <Footer />
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
}
