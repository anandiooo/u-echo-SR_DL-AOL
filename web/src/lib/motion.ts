export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const names = { slow: '--motion-slow', ease: '--ease-morph' };

/** Reads a motion token, so scripts and CSS share the same timing. Tokens are in ms. */
export function motionToken(name: keyof typeof names) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(names[name]).trim();
  // The CSS minifier may write 500ms as .5s.
  return /^[\d.]+s$/.test(value) ? `${parseFloat(value) * 1000}ms` : value;
}

let stop = () => {};

/**
 * Glides an element to the middle of the window, even while it is still changing size.
 * One that is taller than the window lines up with the top instead, so its start is visible.
 * Any scroll, tap or key press from the user takes over at once.
 */
export function glideToCenter(el: HTMLElement) {
  stop();
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const from = el.getBoundingClientRect().top;
  const duration = reducedMotion() ? 0 : parseFloat(motionToken('slow'));
  const start = performance.now();
  let frame = 0;
  const step = (now: number) => {
    const t = duration ? Math.min(1, Math.max(0, now - start) / duration) : 1;
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    const box = el.getBoundingClientRect();
    const goal = Math.max(margin, (window.innerHeight - box.height) / 2);
    const wanted = from + (goal - from) * eased;
    window.scrollBy({ top: box.top - wanted, behavior: 'instant' });
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  stop = () => {
    cancelAnimationFrame(frame);
    events.forEach((e) => window.removeEventListener(e, stop));
    stop = () => {};
  };
  events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
  frame = requestAnimationFrame(step);
}
