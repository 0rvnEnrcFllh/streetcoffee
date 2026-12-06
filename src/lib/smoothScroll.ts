import type Lenis from 'lenis';

let instance: Lenis | null = null;

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function setLenis(next: Lenis | null) {
  instance = next;
}

export function scrollToTop() {
  if (instance) {
    instance.scrollTo(0, { immediate: true });
    return;
  }
  window.scrollTo({ top: 0 });
}

export function scrollToElement(el: HTMLElement) {
  if (instance) {
    instance.scrollTo(el);
    return;
  }
  el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}
