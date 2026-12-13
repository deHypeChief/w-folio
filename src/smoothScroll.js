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
let trip = null; // { from, to, t0, dur, lock } while smoothTo is running

// Guided first scroll: from the landing screen, the first scroll down (wheel, trackpad, keys,
// swipe) takes over and glides the page to one spot (the About peek), then lets go. snapAt()
// gives that spot, or null when off. Input during the glide – and a trackpad's leftover
// momentum right after it – is swallowed, so you land there instead of flying past.
let snapAt = null;
let swallow = false, lastWheel = 0;
export function setSnap(fn) { snapAt = fn; syncTouch(); }

// A touchmove listener that may cancel the swipe (non-passive) makes the browser wait for the
// page's JavaScript before it scrolls each swipe, and the main thread is busy drawing the 3D
// scene, so every swipe starts late and stutters. It is only needed on the landing screen (to
// start the guided glide) and during that glide; everywhere else touch scrolling is left to the
// browser alone.
let touchOn = false;
function syncTouch() {
  if (!el) return;
  const s = snapAt?.();
  const want = !!trip?.lock || (s != null && el.scrollTop <= Math.min(s * 0.12, 120));
  if (want === touchOn) return;
  touchOn = want;
  if (want) el.addEventListener('touchmove', onTouchMove, { passive: false });
  else el.removeEventListener('touchmove', onTouchMove);
}
// Only from the landing screen itself (the top of the page): coming back up from About or the
// story and scrolling down again used to trigger it too, so the page kept snapping back to the
// top of About around there.
const fromTop = (s) => cur <= Math.min(s * 0.12, 120);
function snapDown() {
  const s = snapAt?.();
  if (s == null || trip?.lock) return !!trip?.lock;
  if (cur >= s - 2 || !fromTop(s)) return false; // not starting from the landing screen: scroll as normal
  trip = { from: el.scrollTop, to: clamp(s), t0: performance.now(), dur: 1150, lock: true };
  swallow = true;
  run();
  return true;
}

const max = () => (el ? el.scrollHeight - el.clientHeight : 0);
const clamp = (v) => Math.max(0, Math.min(max(), v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// One step of the glide. It runs at most once a frame: the 3D scene calls pumpScroll() at the
// very start of its frame (before it reads the page or draws), so the page scrolls first and the
// scene is drawn for where the page is *now*; its own rAF (below) only takes over while the
// scene isn't drawing. Before, the step ran after the scene had drawn, so the 3D band edge and
// camera trailed the text by a frame – a judder on every wheel scroll.
let lastStep = -1;
function step(now) {
  if (now === lastStep) return;
  lastStep = now;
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
}
function tick(now) {
  step(now);
  if (el && (trip || cur !== target)) raf = requestAnimationFrame(tick);
  else { raf = 0; syncTouch(); }
}
export function pumpScroll(now) {
  if (raf && el) step(now);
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
  const now = performance.now(), gap = now - lastWheel;
  lastWheel = now;
  if (trip?.lock) return; // gliding: hold on
  if (swallow) { if (gap < 180) return; swallow = false; } // trackpad momentum after the glide
  if (dy > 0 && snapDown()) return;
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
  const down = d > 0 || (e.key === ' ' && !e.shiftKey);
  if ((d || e.key === ' ') && (trip?.lock || (down && snapDown()))) { e.preventDefault(); return; }
  if (d) { e.preventDefault(); if (trip) { trip = null; target = cur; } target = clamp(target + d); run(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); smoothTo(e.key === 'Home' ? 0 : max()); }
}

// touch: a swipe up (page down) on the landing screen starts the glide instead of scrolling
let ty = null;
function onTouchStart(e) { ty = e.touches.length === 1 ? e.touches[0].clientY : null; }
function onTouchMove(e) {
  if (trip?.lock) { e.preventDefault(); return; }
  if (ty == null) return;
  const dy = ty - e.touches[0].clientY;
  if (dy > 6 && !innerScroller(e.target, dy) && snapDown()) e.preventDefault();
  else if (Math.abs(dy) > 6) ty = null; // a normal scroll: leave it alone
}

// scrolled some other way (touch, scrollbar, find-in-page): take that as the new resting point
function onScroll() {
  syncTouch();
  if (raf) return;
  // a native scroll (touch momentum, scrollbar) heading down from the landing screen
  // (not a jump straight past it – a scrollbar drag, find-in-page, a link)
  if (el.scrollTop > cur + 2 && el.scrollTop < (snapAt?.() ?? 0) && snapDown()) return;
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
  el.addEventListener('touchstart', onTouchStart, { passive: true });
  touchOn = false;
  syncTouch();
  window.addEventListener('keydown', onKey);
  return () => {
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('scroll', onScroll);
    el.removeEventListener('touchstart', onTouchStart);
    el.removeEventListener('touchmove', onTouchMove);
    touchOn = false;
    window.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf); raf = 0; el = null;
  };
}
