import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Ensures every route navigation or redirect starts cleanly at the top of the viewport.
 * Disables automatic browser scrollRestoration so mobile Safari/Chrome never jump users
 * back down to a previous page's scroll offset on navigation or redirect.
 */
const ScrollToTop = () => {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
        return;
      }
    }

    const resetTop = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    };

    resetTop();
    const rafId = window.requestAnimationFrame(resetTop);
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname, search, hash]);

  return null;
};

export default ScrollToTop;
