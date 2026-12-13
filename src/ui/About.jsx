import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import { scrollState } from '../scrollState.js';
import Intro from './Intro.jsx';
import Work from './Work.jsx';
import Stack from './Stack.jsx';
import Footer from './Footer.jsx';

const EMAIL = 'dev.hype7@gmail.com';
const STATEMENT =
  'dehypechief®, a creative developer working at the intersection of design, motion and code. Building playful 3D web experiences that move people.';
// Companies he has worked at / with. Add a logo by giving `logo` a path in /public,
// e.g. { name: 'Acme', logo: '/logos/acme.svg' } – without one the name is shown as text.
// `h` sets that logo's height in px (a two-line wordmark needs more than a one-line one).
const COMPANIES = [
  { name: 'Vasera', logo: '/logos/vasera.svg', h: 30 },
  { name: 'Founder Deals', logo: '/logos/founder-deals.png', h: 40 },
];
// the marquee repeats a short list so one copy is always wider than the screen
const LOOP = Array.from({ length: Math.ceil(8 / COMPANIES.length) }, () => COMPANIES).flat();

// Scroll layer over the 3D scene: one empty screen (the hero), then the about section.
// Scrolling drives scrollState.p (camera + creature read it) and --sp on the few things that fade
// with it (set on them, not on the app root: a variable changed on the root makes the browser
// re-style the whole page).
const About = forwardRef(function About({ appRef, onNav }, ref) {
  const [inView, setInView] = useState(false);
  const raf = useRef(0);

  // measure(): where everything on the page is, once a frame while it scrolls. The 3D scene
  // calls it at the start of each of its frames (App.jsx), so the camera and the 3D band use
  // this frame's positions; while the scene is paused, the scroll event's own frame runs it.
  // All the measuring is done first and all the writing after (mixing them makes the browser
  // redo the layout several times a frame), and styles are only written when they change.
  const self = useRef(null);
  const setRef = useCallback((node) => {
    self.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  }, [ref]);
  const dirty = useRef(true);
  const seen = useRef({ top: -1, h: -1 });
  const last = useRef(new WeakMap());
  const setVar = (node, name, v) => {
    let L = last.current.get(node);
    if (!L) last.current.set(node, (L = {}));
    if (L[name] === v) return;
    L[name] = v;
    node.style.setProperty(name, v);
  };
  const measure = useCallback(() => {
    const el = self.current;
    if (!el) return;
    {
      const h = el.clientHeight, top = el.scrollTop;
      if (!dirty.current && top === seen.current.top && h === seen.current.h) return;
      dirty.current = false;
      seen.current.top = top; seen.current.h = h;
      const app = appRef.current;
      // ---- read
      const p = Math.min(1, Math.max(0, top / h));
      const sec = el.querySelector('#intro');
      const band = sec?.querySelector('.band');
      const bandR = band?.getBoundingClientRect();
      const navB = app?.querySelector('.nav')?.getBoundingClientRect().bottom ?? 90;
      const wk = el.querySelector('#work');
      const wkr = wk?.getBoundingClientRect();
      const ft = el.querySelector('#footer')?.getBoundingClientRect().top ?? Infinity;
      const stk = el.querySelector('#stack'), win = stk?.querySelector('.stack-win');
      const winR = win?.getBoundingClientRect();
      const stkTop = stk?.getBoundingClientRect().top ?? Infinity;
      const bodyL = stk?.querySelector('.stack-body')?.getBoundingClientRect().left ?? 0;
      const zone = el.querySelector('.foot-peek');
      const zoneR = zone?.getBoundingClientRect();
      const colsB = el.querySelector('.foot-cols')?.getBoundingClientRect().bottom;
      const elTop = el.getBoundingClientRect().top;
      const ibr = sec?.querySelector('.intro-body')?.getBoundingClientRect();
      const fig = sec?.querySelector('.intro-fig');
      const figTop = fig?.getBoundingClientRect().top;

      // ---- state (no DOM)
      scrollState.p = p;
      if (p > 0.02) dispatchEvent(new Event('page-scrolled')); // the nav docks early if you scroll during the intro
      setInView((v) => (p > 0.45 ? true : p < 0.2 ? false : v));
      let g = 0;
      if (sec) {
        scrollState.stage = Math.min(1, Math.max(0, (top + h - sec.offsetTop) / h));
        g = Math.min(1, Math.max(0, (top - sec.offsetTop + h * 0.35) / (h * 0.75)));
        scrollState.grow = g;
        if (bandR) scrollState.bandTop = bandR.top / h;
      }
      // stack section window: once the page is past the story (he is fully covered anyway),
      // the camera frames him into this window, wherever it sits on screen
      if (winR) {
        // side-by-side layout: he gets all the room left of the text, not just the column
        const wide = bodyL > winR.right;
        Object.assign(scrollState.win, {
          on: stkTop < h * 1.6,
          x: wide ? 0 : winR.left, y: winR.top, w: wide ? bodyL - 32 : winR.width, h: winR.height, W: el.clientWidth, H: h,
        });
      }
      // footer: he peeks his head up out of the see-through strip at the very bottom
      const F = scrollState.foot;
      if (zoneR) {
        F.on = zoneR.top < h;
        F.f = Math.min(1, Math.max(0, (h - zoneR.top) / zoneR.height));
        F.dy = Math.max(0, zoneR.bottom - h);
        // where the footer's text ends on screen: he stays below it (so the links stay readable)
        F.clear = colsB != null ? colsB - elTop : 0;
      }
      // the black story page and the white Work section are solid: while they (together) cover
      // the whole screen no 3D shows, so the render loop can rest – the phone does far less work
      // and scrolling the story stays smooth
      const solid = [ibr, wkr].filter(Boolean).sort((x, y) => x.top - y.top);
      let reach = 0;
      for (const r of solid) if (r.top <= reach + 1 && r.bottom > reach) reach = r.bottom;
      const hidden = reach >= h;
      if (hidden !== scrollState.hidden) {
        scrollState.hidden = hidden;
        dispatchEvent(new CustomEvent('scene-hidden', { detail: hidden }));
      }

      // ---- write
      if (app) for (const n of app.querySelectorAll('.poster, .nav, .ticker')) setVar(n, '--sp', p.toFixed(3));
      if (band) {
        const before = last.current.get(band)?.['--grow'];
        setVar(band, '--grow', (g * g * (3 - 2 * g)).toFixed(3));
        // --grow makes the band taller, which moves its top edge: the 3D band follows that edge,
        // so read it again (only on frames where it changed)
        if (last.current.get(band)['--grow'] !== before) scrollState.bandTop = band.getBoundingClientRect().top / h;
      }
      if (bandR && app) {
        // nav goes light-on-dark once the black page reaches the top of the screen,
        // back to dark-on-light when the white work section reaches it, light again over the footer
        const bt = bandR.top;
        const nav = app.querySelector('.nav');
        if (nav) setVar(nav, '--bandpx', Math.max(0, bt).toFixed(0) + 'px');
        const wt = wkr ? wkr.top : Infinity;
        const dark = (bt < navB + 24 && wt > navB) || ft < navB ? '1' : '';
        if (app.dataset.dark !== dark) app.dataset.dark = dark; // data attr: React re-renders the class list
      }
      if (zoneR && app) {
        const foot = F.on ? '1' : '';
        if (app.dataset.foot !== foot) app.dataset.foot = foot;
      }
      // photo: opens from a small rounded square to the full frame as it comes up the screen
      if (fig && figTop != null) {
        const r = Math.min(1, Math.max(0, (h - figTop) / (h * 0.75)));
        setVar(fig, '--rv', (1 - Math.pow(1 - r, 3)).toFixed(3));
      }
    }
  }, [appRef]);
  useEffect(() => {
    scrollState.measure = measure;
    return () => { if (scrollState.measure === measure) scrollState.measure = null; };
  }, [measure]);
  const onScroll = useCallback(() => {
    dirty.current = true;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(measure);
  }, [measure]);

  useEffect(() => () => { scrollState.p = 0; scrollState.stage = 0; scrollState.grow = 0; }, []);

  let n = 0;
  return (
    <div className="scroller" ref={setRef} onScroll={onScroll}>
      <section className="hero-space" aria-hidden="true" />
      <section id="about" className={'about' + (inView ? ' in' : '')}>
        <p className="about-tag" style={{ '--d': 0 }}>( dehypechief® )</p>
        <h2 className="about-text">
          {STATEMENT.split(' ').map((w, i) => (
            <span key={i} className="w" style={{ '--d': ++n }}>
              {w}{' '}
            </span>
          ))}
        </h2>
        <a className="chat" href={`mailto:${EMAIL}`} style={{ '--d': n + 3 }}>
          <i /> Let's chat
        </a>
        <div className="clients">
          <p className="clients-tag" style={{ '--d': n + 5 }}>Worked with</p>
          {/* marquee: the list twice in a row, slid left by one copy's width, forever */}
          <div className="marquee" style={{ '--d': n + 6 }}>
            <div className="marquee-track">
              {[0, 1].map((copy) => (
                <ul key={copy} aria-hidden={copy === 1}>
                  {LOOP.map((c, i) => (
                    <li key={i} aria-hidden={i >= COMPANIES.length || undefined}>
                      {c.logo ? <img src={c.logo} alt={copy || i >= COMPANIES.length ? '' : c.name} style={c.h ? { height: c.h } : undefined} /> : c.name}
                      <span className="sep" aria-hidden="true">✦</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
      </section>
      <Intro />
      <Work />
      <Stack />
      <Footer onNav={onNav} />
    </div>
  );
});

export default About;
