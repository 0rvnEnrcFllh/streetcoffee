import { useEffect } from 'react';
import Lenis from 'lenis';
import { useApp } from '../context/AppContext';
import { prefersReducedMotion, setLenis } from '../lib/smoothScroll';

const SMOOTH_ROUTES = new Set(['/', '/menu']);

export function SmoothScroll() {
  const { pathname } = useApp();

  useEffect(() => {
    if (!SMOOTH_ROUTES.has(pathname) || prefersReducedMotion()) return;

    const lenis = new Lenis({
      autoRaf: true,
      smoothWheel: true,
      syncTouch: false,
    });
    setLenis(lenis);
    lenis.resize();

    return () => {
      setLenis(null);
      lenis.destroy();
    };
  }, [pathname]);

  return null;
}
