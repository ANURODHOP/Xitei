import React, { Suspense, lazy, useEffect, useState } from 'react';
import fallbackBanner from '../assets/bg-junkFoods.png';

const PlateCanvasInner = lazy(() => import('./PlateCanvasInner'));

/**
 * Lazy opt-in 3D snack platter viewer:
 * - Never blocks initial landing page paint or fetches the 16 MB .glb automatically
 * - Shows lightweight optimized image preview immediately
 * - Loads 3D scene only when user chooses "Launch 3D View"
 * - Falls back cleanly to static preview if loading exceeds 10s, WebGL fails, or reduced-motion is preferred
 */
const PlateViewer3D = () => {
  const [activated, setActivated] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!activated || modelLoaded) return undefined;
    const timer = window.setTimeout(() => {
      if (!modelLoaded) {
        setTimedOut(true);
        setActivated(false);
      }
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [activated, modelLoaded]);

  const staticPreview = (
    <div className="w-full h-full relative bg-slate-100">
      <img
        src={fallbackBanner}
        alt="Fresh snack platter showcase"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/20 to-transparent flex flex-col justify-between p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="px-2 py-0.5 rounded bg-white/95 text-slate-800 text-[10px] font-bold uppercase tracking-wide">
            Fast-Food Showcase
          </span>
          {timedOut && (
            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
              Standard view active
            </span>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs text-white/95 font-medium leading-snug">
            Interactive 3D view loads on demand to keep mobile browsing instant.
          </p>
          <button
            type="button"
            onClick={() => {
              setTimedOut(false);
              setModelLoaded(false);
              setActivated(true);
            }}
            className="w-full py-2 px-3 rounded bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-extrabold transition-colors cursor-pointer"
          >
            Launch Interactive 3D Platter
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-[460px] min-w-0 aspect-[16/10] lg:aspect-square bg-slate-50 border border-slate-200 rounded-md overflow-hidden relative">
      {!activated ? (
        staticPreview
      ) : (
        <>
          <div className="absolute top-2.5 left-2.5 z-20 bg-white/95 border border-slate-200 rounded px-2 py-1 text-[10px] font-bold text-slate-700 pointer-events-none">
            {modelLoaded ? 'Drag to rotate 360°' : 'Loading 3D...'}
          </div>
          <button
            type="button"
            onClick={() => setActivated(false)}
            className="absolute top-2.5 right-2.5 z-20 bg-white/95 hover:bg-white border border-slate-200 rounded px-2 py-1 text-[10px] font-bold text-slate-700 cursor-pointer"
          >
            Back to Preview
          </button>

          <Suspense
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-center p-4">
                <div className="w-7 h-7 border-2 border-slate-300 border-t-blue-700 rounded-full animate-spin mb-2" />
                <p className="text-xs font-semibold text-slate-700">Initializing 3D engine...</p>
              </div>
            }
          >
            <PlateCanvasInner
              fallbackUI={staticPreview}
              reducedMotion={reducedMotion}
              onLoaded={() => setModelLoaded(true)}
              onWebGLError={() => {
                setTimedOut(true);
                setActivated(false);
              }}
            />
          </Suspense>
        </>
      )}
    </div>
  );
};

export default PlateViewer3D;
