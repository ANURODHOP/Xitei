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
    const drinkOrNoodle =
      products.find(
        (p) =>
          p.category?.name?.toLowerCase().includes('beverage') ||
          p.category?.name?.toLowerCase().includes('instant')
      ) ||
      products[1] ||
      firstWithImage;
    const utilityOrStationery =
      products.find(
        (p) =>
          p.category?.name?.toLowerCase().includes('station') ||
          p.category?.name?.toLowerCase().includes('utilit')
      ) ||
      products[2] ||
      firstWithImage;

    return [
      {
        id: 'express',
        badge: 'Quick Commerce Hub',
        title: 'Snacks, Cold Drinks & Daily Essentials in Minutes',
        subtitle: `Browse ${products.length || 'our'} live-stocked products across ${
          categories.length || '6'
        } everyday aisles with real-time order tracking.`,
        ctaLabel: 'Browse All Aisles',
        ctaTo: '/home',
        secondaryLabel: 'Special Offers',
        secondaryTo: '/home?discounted=true',
        bgClass: 'bg-blue-800',
        featuredProduct: firstWithImage,
      },
      {
        id: 'cravings',
        badge: 'Instant Cravings & Beverages',
        title: 'Chocolates, Chips & Hot Cup Noodles Ready Now',
        subtitle:
          'Fresh shelf stock packed immediately after Stripe checkout confirmation with live rider ETA updates.',
        ctaLabel: 'Shop Snacks & Drinks',
        ctaTo: `/home?category=${encodeURIComponent('Snacks & Chips')}`,
        secondaryLabel: 'Best Sellers',
        secondaryTo: '/home?sort=popular',
        bgClass: 'bg-slate-900',
        featuredProduct: drinkOrNoodle,
      },
      {
        id: 'utilities',
        badge: 'Desk & Home Restock',
        title: 'Notebooks, Smooth Gel Pens & Everyday Batteries',
        subtitle:
          'Restock study supplies and home utilities anytime without waiting days for parcel delivery.',
        ctaLabel: 'Shop Stationery',
        ctaTo: `/home?category=${encodeURIComponent('Stationery & Supplies')}`,
        secondaryLabel: 'Daily Utilities',
        secondaryTo: `/home?category=${encodeURIComponent('Daily Utilities')}`,
        bgClass: 'bg-blue-950',
        featuredProduct: utilityOrStationery,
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
    return (flagged.length >= 4 ? flagged : products).slice(0, 8);
  }, [products]);

  const discountedProducts = useMemo(() => {
    return products.filter((p) => getDiscountPercent(p.price, p.original_price) > 0);
  }, [products]);

  const snacksAndDrinks = useMemo(() => {
    return products.filter((p) => {
      const cat = (p.category?.name || '').toLowerCase();
      return (
        cat.includes('snack') ||
        cat.includes('chocolate') ||
        cat.includes('beverage') ||
        cat.includes('instant')
      );
    });
  }, [products]);

  const stationeryAndUtilities = useMemo(() => {
    return products.filter((p) => {
      const cat = (p.category?.name || '').toLowerCase();
      return cat.includes('station') || cat.includes('utilit');
    });
  }, [products]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <Navbar onOpenCart={() => setIsCartOpen(true)} />

      {/* 1. Category Navigation Strip */}
      <section className="bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1 touch-pan-x overscroll-x-contain">
            <Link
              to="/home"
              className="flex flex-col items-center justify-center min-w-[92px] sm:min-w-[108px] px-3 py-2.5 rounded-md border border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50 transition-colors shrink-0 text-center"
            >
              <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center mb-1.5">
                <CategoryIcon name="all" className="h-5 w-5" />
              </div>
              <span className="text-xs font-bold text-slate-800 whitespace-nowrap">All Aisles</span>
            </Link>

            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/home?category=${encodeURIComponent(cat.name)}`}
                className="flex flex-col items-center justify-center min-w-[104px] sm:min-w-[120px] px-3 py-2.5 rounded-md border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50 transition-colors shrink-0 text-center"
              >
                <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center mb-1.5">
                  <CategoryIcon name={cat.name} className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-slate-800 whitespace-nowrap">{cat.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Quick-Commerce Promotional Banner + Lazy 3D Showcase */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-5 pb-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Promotional Slider */}
          <div
            className={`lg:col-span-8 min-w-0 rounded-md overflow-hidden shadow-sm border border-slate-200 ${slide.bgClass} text-white flex flex-col justify-between transition-colors duration-300`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="p-6 sm:p-8 lg:p-9 grid grid-cols-1 md:grid-cols-12 gap-6 items-center flex-grow">
              <div className="md:col-span-7 space-y-3.5">
                <span className="inline-block px-2.5 py-1 rounded bg-amber-400 text-slate-900 text-[11px] font-extrabold uppercase tracking-wider">
                  {slide.badge}
                </span>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-tight tracking-tight text-white">
                  {slide.title}
                </h1>
                <p className="text-sm text-blue-100 leading-relaxed max-w-lg">{slide.subtitle}</p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Link
                    to={slide.ctaTo}
                    className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-sm rounded shadow-xs transition-colors"
                  >
                    {slide.ctaLabel}
                  </Link>
                  <Link
                    to={slide.secondaryTo}
                    className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold text-sm rounded border border-white/25 transition-colors"
                  >
                    {slide.secondaryLabel}
                  </Link>
                </div>
              </div>

              <div className="md:col-span-5 flex justify-center">
                {slide.featuredProduct ? (
                  <Link
                    to={`/products/${slide.featuredProduct.id}`}
                    className="w-full max-w-[220px] bg-white rounded-md p-3.5 shadow-md text-slate-900 hover:scale-[1.02] transition-transform"
                  >
                    <div className="aspect-square bg-slate-50 rounded mb-2.5 overflow-hidden flex items-center justify-center p-2">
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
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatPrice(slide.featuredProduct.price)}
                      </span>
                      <span className="text-[11px] font-semibold text-orange-600">View &rarr;</span>
                    </div>
                  </Link>
                ) : (
                  <div className="w-full max-w-[220px] aspect-square bg-white/10 rounded-md animate-pulse" />
                )}
              </div>
            </div>

            {/* Carousel Controls */}
            <div className="px-6 py-2.5 bg-black/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => setActiveSlide(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeSlide ? 'w-7 bg-amber-400' : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous slide"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                  className="p-1.5 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Lazy On-Demand 3D Fast-Food Platter Showcase */}
          <div className="lg:col-span-4 min-w-0 bg-white border border-slate-200 rounded-md p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
                  Interactive Showcase
                </span>
                <h2 className="text-sm font-bold text-slate-900">Snack &amp; Fast-Food 3D Platter</h2>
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

      {/* 3. Express Assurance Bar */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-2">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {ASSURANCE_ITEMS.map((item) => (
            <div
              key={item.title}
              className="bg-white border border-slate-200 rounded-md px-3.5 py-3 flex items-center gap-3"
            >
              <div className="w-9 h-9 rounded bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  {item.icon}
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">{item.title}</p>
                <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Popular & Featured Grid */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-2.5">
        <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-4 pb-3.5 mb-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-blue-700" />
              <div>
                <h2 className="text-base sm:text-xl font-extrabold text-slate-900">Popular Picks Right Now</h2>
                <p className="text-xs text-slate-500">Top stocked snacks, drinks &amp; daily essentials</p>
              </div>
            </div>
            <Link
              to="/home?sort=featured"
              className="px-3.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded transition-colors shrink-0"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="border border-slate-200 rounded-md p-4 animate-pulse">
                  <div className="aspect-[4/3] bg-slate-100 rounded mb-3" />
                  <div className="h-3 w-1/3 bg-slate-100 rounded mb-2" />
                  <div className="h-4 w-3/4 bg-slate-100 rounded mb-3" />
                  <div className="h-9 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No products available yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Special Offers & Deals Carousel */}
      {!loading && discountedProducts.length > 0 && (
        <ProductCarousel
          title="Special Offers & Value Drops"
          subtitle="Instant savings on in-stock pantry staples"
          accentClass="bg-orange-600"
          viewAllTo="/home?discounted=true"
          products={discountedProducts}
          testId="carousel-offers"
        />
      )}

      {/* 6. Best Sellers Carousel */}
      {!loading && popularProducts.length > 0 && (
        <ProductCarousel
          title="Best Sellers"
          subtitle="Most frequently ordered across neighborhoods"
          accentClass="bg-emerald-600"
          viewAllTo="/home?sort=popular"
          products={popularProducts}
          testId="carousel-bestsellers"
        />
      )}

      {/* 7. Snacks, Beverages & Quick Meals Carousel */}
      {!loading && snacksAndDrinks.length > 0 && (
        <ProductCarousel
          title="Snacks, Beverages & Quick Meals"
          subtitle="Chips, dark chocolate, chilled cola & hot cup noodles"
          accentClass="bg-amber-500"
          viewAllTo={`/home?category=${encodeURIComponent('Snacks & Chips')}`}
          products={snacksAndDrinks}
          testId="carousel-snacks"
        />
      )}

      {/* 8. Stationery & Daily Utilities + New Arrivals */}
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
          title="Recently Restocked & New Arrivals"
          subtitle="Freshly added to Xitei shelves"
          accentClass="bg-blue-700"
          viewAllTo="/home?sort=newest"
          products={newestProducts}
          testId="carousel-newest"
        />
      )}

      <Footer />
      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </div>
  );
}
