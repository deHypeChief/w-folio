// Inertia ("smooth") scrolling for the page's scroll container.
//  - mouse wheel / trackpad: the page glides towards where you scrolled instead of jumping
//  - arrow keys, Page Up/Down, Home/End: same glide
//  - smoothTo(top): an eased trip for nav links / back to top (slower for longer trips)
//  - touch screens keep their own native momentum scrolling (already smooth)
// The container is still scrolled natively (scrollTop), so sticky elements and scroll events
// work as usual.

const LERP = 7.5; // how fast the page catches up with the wheel (per second)

let el = null;
let cur = 0, target = 0, raf = 0, last = 0;
let trip = null; // { from, to, t0, dur } while smoothTo is running

const max = () => (el ? el.scrollHeight - el.clientHeight : 0);
const clamp = (v) => Math.max(0, Math.min(max(), v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (trip) {
    const u = Math.min(1, (now - trip.t0) / trip.dur);
    cur = target = trip.from + (trip.to - trip.from) * ease(u);
    if (u >= 1) trip = null;
  } else {
    cur += (target - cur) * (1 - Math.exp(-dt * LERP));
    if (Math.abs(target - cur) < 0.4) cur = target;
  }
  el.scrollTop = cur;
  if (trip || cur !== target) raf = requestAnimationFrame(tick);
  else raf = 0;
}
function run() {
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}

// does something inside the page want this wheel event for itself (a scrollable list)?
function innerScroller(node, dy) {
  for (let n = node; n && n !== el; n = n.parentElement) {
    if (n.scrollHeight > n.clientHeight + 1) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && (dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return true;
    }
  }
  return false;
}

function onWheel(e) {
  if (e.ctrlKey) return; // pinch-zoom
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 16;
  else if (e.deltaMode === 2) dy *= el.clientHeight;
  if (!dy || innerScroller(e.target, dy)) return;
  e.preventDefault();
  if (trip) { trip = null; target = cur; }
  target = clamp(target + dy);
  run();
}

function onKey(e) {
  if (!el || el.offsetParent === null || getComputedStyle(el).visibility === 'hidden') return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  const h = el.clientHeight;
  const d = { ArrowDown: 120, ArrowUp: -120, PageDown: h * 0.85, PageUp: -h * 0.85 }[e.key];
  if (d) { e.preventDefault(); if (trip) { trip = null; target = cur; } target = clamp(target + d); run(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); smoothTo(e.key === 'Home' ? 0 : max()); }
}

// scrolled some other way (touch, scrollbar, find-in-page): take that as the new resting point
function onScroll() {
  if (raf) return;
  cur = target = el.scrollTop;
}

export function smoothTo(top) {
  if (!el) return;
  const to = clamp(top);
  const dist = Math.abs(to - el.scrollTop);
  if (dist < 1) return;
  trip = { from: el.scrollTop, to, t0: performance.now(), dur: Math.min(1800, 650 + dist * 0.18) };
  run();
}

// jump straight there (no animation), e.g. while the page is hidden
export function jumpTo(top) {
  if (!el) return;
  trip = null;
  cur = target = clamp(top);
  el.scrollTop = cur;
}

export function attachSmoothScroll(node) {
  if (!node || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  el = node;
  cur = target = el.scrollTop;
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('scroll', onScroll);
    window.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf); raf = 0; el = null;
  };
}
