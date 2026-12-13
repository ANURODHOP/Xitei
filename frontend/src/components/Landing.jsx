import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Navbar from './Navbar';
import Footer from './Footer';
import ProductCard from './ProductCard';
import { API_URL } from '../utils/api';

const PlateViewer3D = lazy(() => import('./PlateViewer3D'));

const TRUST_FEATURES = [
  {
    title: 'Real-Time Inventory',
    description: 'Every item displays verified stock availability. Overselling is prevented automatically at checkout.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    ),
  },
  {
    title: 'Stripe-Secured Checkout',
    description: 'Encrypted card processing through Stripe with instant server-side validation and order creation.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
    ),
  },
  {
    title: 'Order Tracking & Care',
    description: 'Review your full order history anytime, track fulfillment status, or cancel eligible orders in one click.',
    icon: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12" />
    ),
  },
];

export default function Landing() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const featuredProducts = products.filter((p) => p.is_featured);
  const showcaseProducts = featuredProducts.length > 0 ? featuredProducts.slice(0, 4) : products.slice(0, 4);
  const newArrivals = [...products]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 overflow-x-hidden">
      <Navbar />

      {/* Hero Section */}
      <section className="border-b border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 min-w-0">
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200 mb-5">
              Everyday Essentials &bull; Live Stock Tracking
            </span>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-gray-900 leading-[1.12]">
              Quality products, honest stock, fast delivery.
            </h1>

            <p className="mt-4 text-base sm:text-lg text-gray-600 max-w-xl leading-relaxed">
              Browse fresh snacks, apparel, footwear, and everyday essentials with verified real-time inventory and secure Stripe checkout.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/home"
                className="px-6 py-3 bg-gray-900 text-white text-sm font-semibold rounded-md hover:bg-black transition-colors"
              >
                Shop All Products
              </Link>
              <Link
                to="/register"
                className="px-6 py-3 border border-gray-300 text-gray-800 text-sm font-semibold rounded-md hover:bg-gray-50 hover:border-gray-400 transition-colors"
              >
                Create Free Account
              </Link>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100 grid grid-cols-3 gap-4 max-w-md">
              <div>
                <p className="text-lg font-bold text-gray-900">{products.length || '—'}</p>
                <p className="text-xs text-gray-500">Catalog Items</p>
              </div>
              <div>
                <p className="text-lg font-bold text-gray-900">{categories.length || '—'}</p>
                <p className="text-xs text-gray-500">Categories</p>
              </div>
              <div>
                <p className="text-lg font-bold text-gray-900">100%</p>
                <p className="text-xs text-gray-500">Stripe Secured</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 min-w-0 flex justify-center lg:justify-end">
            <Suspense
              fallback={
                <div className="w-full max-w-[460px] aspect-square bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-center text-xs text-gray-500">
                  Loading 3D showcase...
                </div>
              }
            >
              <PlateViewer3D />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      {categories.length > 0 && (
        <section className="bg-gray-50 border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Shop by Category</h2>
                <p className="text-sm text-gray-500">Jump straight into what you need</p>
              </div>
              <Link to="/home" className="text-sm font-semibold text-gray-900 hover:underline">
                View all &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/home?category=${encodeURIComponent(cat.name)}`}
                  className="bg-white border border-gray-200 rounded-lg p-4 hover:border-gray-400 hover:shadow-sm transition-all flex flex-col justify-between"
                >
                  <span className="text-sm font-semibold text-gray-900">{cat.name}</span>
                  <span className="text-xs text-gray-500 mt-1">
                    {cat.product_count ?? 0} {cat.product_count === 1 ? 'item' : 'items'}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {featuredProducts.length > 0 ? 'Featured Products' : 'Popular Products'}
            </h2>
            <p className="text-sm text-gray-500 mt-1">Real-time stock and pricing from our store catalog</p>
          </div>
          <Link to="/home?sort=featured" className="text-sm font-semibold text-gray-900 hover:underline">
            Explore catalog &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="border border-gray-200 rounded-lg p-4 bg-white animate-pulse">
                <div className="aspect-square bg-gray-100 rounded mb-4" />
                <div className="h-3 w-1/3 bg-gray-100 rounded mb-2" />
                <div className="h-4 w-3/4 bg-gray-100 rounded mb-4" />
                <div className="h-9 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        ) : showcaseProducts.length === 0 ? (
          <div className="border border-dashed border-gray-300 rounded-lg p-10 text-center text-sm text-gray-500">
            No products available yet. Sign in as an admin to add products.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {showcaseProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* New Arrivals */}
      {!loading && newArrivals.length > 0 && (
        <section className="bg-gray-50 border-t border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-7">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">New Arrivals</h2>
                <p className="text-sm text-gray-500 mt-1">Recently added to Xitei inventory</p>
              </div>
              <Link to="/home?sort=newest" className="text-sm font-semibold text-gray-900 hover:underline">
                See newest &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {newArrivals.map((product) => (
                <ProductCard key={`new-${product.id}`} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Trust & Why Xitei */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TRUST_FEATURES.map((item) => (
            <div key={item.title} className="p-6 border border-gray-200 rounded-lg bg-white">
              <div className="w-10 h-10 bg-gray-100 rounded-md flex items-center justify-center mb-4 text-gray-800">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  {item.icon}
                </svg>
              </div>
              <h3 className="text-base font-semibold text-gray-900">{item.title}</h3>
              <p className="mt-1.5 text-sm text-gray-600 leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14">
        <div className="bg-gray-900 rounded-xl px-6 sm:px-10 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Ready to place your order?</h2>
            <p className="mt-1.5 text-sm text-gray-300 max-w-lg">
              Create your Xitei account to save your cart, complete fast Stripe payments, and track every order.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/home"
              className="px-5 py-2.5 bg-white text-gray-900 text-sm font-semibold rounded-md hover:bg-gray-100 transition-colors"
            >
              Browse Shop
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 border border-gray-600 text-white text-sm font-semibold rounded-md hover:bg-gray-800 transition-colors"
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
