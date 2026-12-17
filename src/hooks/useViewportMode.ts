import { useEffect, useState } from 'react';

export interface ViewportMode {
  isMobile: boolean;
  isTouchDevice: boolean;
  viewportWidth: number;
}

function detectViewport(): ViewportMode {
  if (typeof window === 'undefined') {
    return { isMobile: false, isTouchDevice: false, viewportWidth: 1280 };
  }
  const viewportWidth = window.innerWidth;
  const coarsePointer =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  // Treat narrow screens (< 768px) or touch-primary mobile/tablet (< 1024px & coarse) as Mobile/PE
  const isMobile = viewportWidth < 768 || (coarsePointer && viewportWidth < 960);
  return {
    isMobile,
    isTouchDevice: coarsePointer || hasTouch,
    viewportWidth,
  };
}

export function useViewportMode(): ViewportMode {
  const [mode, setMode] = useState<ViewportMode>(detectViewport);

  useEffect(() => {
    const update = () => setMode(detectViewport());
    window.addEventListener('resize', update);
    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mq?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);

  return mode;
}
