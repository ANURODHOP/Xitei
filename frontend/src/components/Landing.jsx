import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import ProductCard from './ProductCard';
import CategoryIcon from './CategoryIcon';
import { API_URL, formatPrice, getImageUrl } from '../utils/api';

const PlateViewer3D = lazy(() => import('./PlateViewer3D'));

const ASSURANCE_ITEMS = [
  {
    title: 'Verified Live Stock',
    subtitle: 'Real-time availability on every item',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    title: 'Free Standard Delivery',
    subtitle: 'Included across all marketplace orders',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    ),
  },
  {
    title: 'Stripe-Secured Payments',
    subtitle: '256-bit encrypted card checkout',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
    ),
  },
  {
    title: 'Instant Order Tracking',
    subtitle: 'Live status & 1-click cancellation',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    ),
  },
];

export default function Landing() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          axios.get(`${API_URL}/api/products/`),
          axios.get(`${API_URL}/api/products/categories/`),
        ]);
        if (!active) return;
        setProducts(Array.isArray(prodRes.data) ? prodRes.data : []);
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
    const snackItem =
      products.find((p) => p.category?.name?.toLowerCase().includes('snack')) || products[1] || firstWithImage;
    const fashionItem =
      products.find(
        (p) =>
          p.category?.name?.toLowerCase().includes('shoe') ||
          p.category?.name?.toLowerCase().includes('fashion')
      ) ||
      products[2] ||
      firstWithImage;

    return [
      {
        id: 'marketplace',
        badge: 'Xitei Marketplace',
        title: 'Everyday Essentials, Fashion & Snacks Delivered Fast',
        subtitle: `Explore ${products.length || 'our'} verified in-stock products across ${
          categories.length || 'multiple'
        } categories with real-time availability and instant Stripe checkout.`,
        ctaLabel: 'Shop All Products',
        ctaTo: '/home',
        secondaryLabel: 'New Arrivals',
        secondaryTo: '/home?sort=newest',
        bgClass: 'bg-blue-800',
        accentClass: 'bg-amber-400 text-slate-900',
        featuredProduct: firstWithImage,
      },
      {
        id: 'snacks',
        badge: 'Fresh Pantry & Snacks',
        title: 'Craving Quick Bites & Daily Must-Haves?',
        subtitle: 'Order popular snacks and stationery directly from live warehouse stock — zero guesswork at checkout.',
        ctaLabel: 'Browse Snacks & Essentials',
        ctaTo: '/home?category=Snacks',
        secondaryLabel: 'View In-Stock Items',
        secondaryTo: '/home',
        bgClass: 'bg-slate-900',
        accentClass: 'bg-orange-500 text-white',
        featuredProduct: snackItem,
      },
      {
        id: 'style',
        badge: 'Footwear & Apparel',
        title: 'Step Up Your Wardrobe With Trusted Brands',
        subtitle: 'Discover footwear and denim styles with live stock counters and instant order confirmation.',
        ctaLabel: 'Shop Fashion & Shoes',
        ctaTo: '/home?category=Shoes',
        secondaryLabel: 'All Categories',
        secondaryTo: '/home',
        bgClass: 'bg-blue-950',
        accentClass: 'bg-amber-400 text-slate-900',
        featuredProduct: fashionItem,
      },
    ];
  }, [products, categories]);

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const featuredProducts = useMemo(() => {
    const feat = products.filter((p) => p.is_featured);
    return (feat.length > 0 ? feat : products).slice(0, 4);
  }, [products]);

  const newArrivals = useMemo(
    () => [...products].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5),
    [products]
  );

  const categoryShelves = useMemo(() => {
    return categories
      .map((cat) => ({
        category: cat,
        items: products.filter((p) => p.category?.id === cat.id).slice(0, 4),
      }))
      .filter((shelf) => shelf.items.length > 0);
  }, [categories, products]);

  const slide = slides[activeSlide] || slides[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 overflow-x-hidden">
      <Navbar />

      {/* 1. Category Navigation Strip */}
      {categories.length > 0 && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
            <div className="flex items-center justify-between sm:justify-start gap-3 sm:gap-6 overflow-x-auto no-scrollbar">
              <Link
                to="/home"
                className="flex flex-col items-center gap-1.5 min-w-[78px] px-2 py-1.5 rounded-md hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors shrink-0"
              >
                <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700">
                  <CategoryIcon name="all" className="h-5 w-5" />
                </div>
                <span className="text-xs font-semibold whitespace-nowrap">All Deals</span>
              </Link>

              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/home?category=${encodeURIComponent(cat.name)}`}
                  className="flex flex-col items-center gap-1.5 min-w-[82px] px-2 py-1.5 rounded-md hover:bg-blue-50 text-slate-700 hover:text-blue-700 transition-colors shrink-0"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-blue-700">
                    <CategoryIcon name={cat.name} className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold whitespace-nowrap">{cat.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 2. Commercial Hero Banner Carousel + Interactive 3D Platter Card */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4 pb-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Promotional Banner Carousel */}
          <div
            className={`lg:col-span-8 min-w-0 relative rounded-md overflow-hidden border border-slate-200 shadow-xs ${slide.bgClass} text-white transition-colors duration-500 flex flex-col justify-between`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center flex-grow">
              <div className="md:col-span-7 space-y-4">
                <span className={`inline-block px-2.5 py-1 rounded-sm text-[11px] font-bold uppercase tracking-wider ${slide.accentClass}`}>
                  {slide.badge}
                </span>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-white">
                  {slide.title}
                </h1>

                <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed max-w-lg">
                  {slide.subtitle}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Link
                    to={slide.ctaTo}
                    className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded transition-colors shadow-xs"
                  >
                    {slide.ctaLabel}
                  </Link>
                  <Link
                    to={slide.secondaryTo}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold rounded transition-colors"
                  >
                    {slide.secondaryLabel}
                  </Link>
                </div>
              </div>

              {/* Dynamic Featured Product Spotlight inside Banner */}
              <div className="md:col-span-5 flex justify-center">
                {slide.featuredProduct ? (
                  <Link
                    to={`/products/${slide.featuredProduct.id}`}
                    className="w-full max-w-[230px] bg-white text-slate-900 rounded-md p-3.5 shadow-md border border-slate-200 hover:shadow-lg transition-shadow"
                  >
                    <div className="aspect-square bg-white rounded border border-slate-100 flex items-center justify-center overflow-hidden mb-2.5">
                      {getImageUrl(slide.featuredProduct.image) ? (
                        <img
                          src={getImageUrl(slide.featuredProduct.image)}
                          alt={slide.featuredProduct.name}
                          className="w-full h-full object-contain p-2"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">Product</span>
                      )}
                    </div>
                    <p className="text-[10px] font-bold uppercase text-blue-700">
                      {slide.featuredProduct.category?.name || 'Featured'}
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
            <div className="px-6 py-3 bg-black/20 flex items-center justify-between">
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

          {/* Right: Interactive 3D Fast-Food Platter Showcase Card */}
          <div className="lg:col-span-4 min-w-0 bg-white border border-slate-200 rounded-md p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600">
                  Interactive Showcase
                </span>
                <h2 className="text-sm font-bold text-slate-900">Fresh Fast-Food Platter 3D</h2>
              </div>
              <Link
                to="/home?category=Snacks"
                className="text-xs font-semibold text-blue-700 hover:underline shrink-0"
              >
                Shop Food &rarr;
              </Link>
            </div>

            <div className="flex-grow flex items-center justify-center">
              <Suspense
                fallback={
                  <div className="w-full aspect-square bg-slate-50 border border-slate-200 rounded flex items-center justify-center text-xs text-slate-500">
                    Loading 3D showcase...
                  </div>
                }
              >
                <PlateViewer3D />
              </Suspense>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Compact Assurance Bar */}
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

      {/* 4. Featured & Top Picks Shelf */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-3">
        <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between gap-4 pb-3.5 mb-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-blue-700" />
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">Featured &amp; Top Picks</h2>
                <p className="text-xs text-slate-500">Curated marketplace products with live stock updates</p>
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
              No products found in the catalog yet.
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

      {/* 5. New Arrivals Horizontal Scroll Shelf */}
      {!loading && newArrivals.length > 0 && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-3">
          <div className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 shadow-xs">
            <div className="flex items-center justify-between gap-4 pb-3.5 mb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <span className="w-1.5 h-6 rounded-full bg-orange-500" />
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">New Arrivals</h2>
                  <p className="text-xs text-slate-500">Latest additions to Xitei inventory</p>
                </div>
              </div>
              <Link
                to="/home?sort=newest"
                className="px-3.5 py-1.5 border border-blue-700 text-blue-700 hover:bg-blue-50 text-xs font-bold rounded transition-colors shrink-0"
              >
                Explore Newest
              </Link>
            </div>

            <div className="flex gap-4 overflow-x-auto pb-2 snap-x">
              {newArrivals.map((product) => (
                <div key={`new-${product.id}`} className="min-w-[230px] sm:min-w-[250px] flex-1 snap-start">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. Dynamic Category Shelves from Real Database Categories */}
      {!loading && categoryShelves.length > 0 && (
        <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {categoryShelves.map(({ category, items }) => (
              <div key={category.id} className="bg-white border border-slate-200 rounded-md p-4 sm:p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                      <CategoryIcon name={category.name} className="h-4 w-4" />
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{category.name}</h2>
                  </div>
                  <Link
                    to={`/home?category=${encodeURIComponent(category.name)}`}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    Shop {category.name} &rarr;
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {items.map((product) => (
                    <ProductCard key={`cat-${category.id}-${product.id}`} product={product} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 7. Marketplace Account CTA Strip */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-5">
        <div className="bg-blue-800 rounded-md px-6 sm:px-8 py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-white">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold">Save items to your Wishlist &amp; Checkout Faster</h2>
            <p className="text-sm text-blue-100 mt-1">
              Sign in or create a free Xitei account to track orders, save favorites, and complete secure Stripe payments.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/home"
              className="px-5 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-900 text-sm font-bold rounded transition-colors"
            >
              Browse All Products
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 bg-white text-blue-800 hover:bg-blue-50 text-sm font-bold rounded transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
