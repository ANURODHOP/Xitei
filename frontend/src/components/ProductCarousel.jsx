import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from './ProductCard';

/**
 * Mobile-safe horizontal product carousel:
 * Uses pure native horizontal touch scrolling (`overflow-x-auto touch-pan-x overscroll-x-contain`)
 * with zero touch-event interceptors so vertical page scroll and mobile swipe both remain fluid.
 * Shows 2 cards + a peek of the 3rd on mobile for clear swipe affordance.
 */
const ProductCarousel = ({
  title,
  subtitle = '',
  accentClass = 'bg-blue-700',
  viewAllTo = '/home',
  products = [],
  testId = 'product-carousel',
}) => {
  const trackRef = useRef(null);

  if (!Array.isArray(products) || products.length === 0) {
    return null;
  }

  const scrollByCards = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section className="max-w-7xl mx-auto w-full px-3 sm:px-6 py-2">
      <div className="bg-white border border-slate-200/90 rounded-lg p-3.5 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3 pb-3 mb-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-1 h-5 sm:h-6 rounded-full shrink-0 ${accentClass}`} />
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-xl font-extrabold text-slate-900 truncate">{title}</h2>
              {subtitle && <p className="text-[11px] sm:text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollByCards(-1)}
                aria-label={`Scroll ${title} left`}
                className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => scrollByCards(1)}
                aria-label={`Scroll ${title} right`}
                className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
            <Link
              to={viewAllTo}
              className="text-[11px] sm:text-xs font-bold text-blue-700 hover:text-blue-900 px-2.5 py-1.5 rounded-md bg-blue-50 hover:bg-blue-100 transition-colors"
            >
              See All &rarr;
            </Link>
          </div>
        </div>

        <div
          ref={trackRef}
          data-testid={testId}
          className="flex gap-2.5 sm:gap-3.5 overflow-x-auto pb-1.5 snap-x snap-proximity touch-pan-x overscroll-x-contain no-scrollbar"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {products.map((product) => (
            <div
              key={product.id}
              className="w-[44vw] min-w-[162px] max-w-[238px] sm:w-[222px] md:w-[236px] shrink-0 snap-start"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ProductCarousel;
