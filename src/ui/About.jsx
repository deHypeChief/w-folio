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
// Scrolling drives scrollState.p (camera + creature read it) and --sp on the app root.
const About = forwardRef(function About({ appRef, onNav }, ref) {
  const [inView, setInView] = useState(false);
  const raf = useRef(0);

  const onScroll = useCallback((e) => {
    const el = e.currentTarget;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const p = Math.min(1, Math.max(0, el.scrollTop / el.clientHeight));
      scrollState.p = p;
      if (p > 0.02) dispatchEvent(new Event('page-scrolled')); // the nav docks early if you scroll during the intro

      appRef.current?.style.setProperty('--sp', p.toFixed(3));
      setInView((v) => (p > 0.45 ? true : p < 0.2 ? false : v));
      const h = el.clientHeight, top = el.scrollTop;
      const sec = el.querySelector('#intro');
      if (sec) {
        scrollState.stage = Math.min(1, Math.max(0, (top + h - sec.offsetTop) / h));
        const g = Math.min(1, Math.max(0, (top - sec.offsetTop + h * 0.35) / (h * 0.75)));
        scrollState.grow = g;
        sec.style.setProperty('--grow', (g * g * (3 - 2 * g)).toFixed(3));
        const band = sec.querySelector('.band');
        if (band) scrollState.bandTop = band.getBoundingClientRect().top / h;
        // nav goes light-on-dark once the black page reaches the top of the screen
        if (band && appRef.current) {
          const bt = band.getBoundingClientRect().top;
          const navB = appRef.current.querySelector('.nav')?.getBoundingClientRect().bottom ?? 90;
          appRef.current.style.setProperty('--bandpx', Math.max(0, bt).toFixed(0) + 'px');
          // …and back to dark-on-light when the white work section reaches it
          const wk = el.querySelector('#work');
          const wt = wk ? wk.getBoundingClientRect().top : Infinity;
          // …and light-on-dark again over the black footer
          const ft = el.querySelector('#footer')?.getBoundingClientRect().top ?? Infinity;
          appRef.current.dataset.dark = (bt < navB + 24 && wt > navB) || ft < navB ? '1' : ''; // data attr: React re-renders the class list
        }
        // stack section window: once the page is past the story (he is fully covered anyway),
        // the camera frames him into this window, wherever it sits on screen
        const stk = el.querySelector('#stack'), win = stk?.querySelector('.stack-win');
        if (win) {
          const r = win.getBoundingClientRect();
          // side-by-side layout: he gets all the room left of the text, not just the column
          const bl = stk.querySelector('.stack-body')?.getBoundingClientRect().left ?? 0;
          const wide = bl > r.right;
          Object.assign(scrollState.win, {
            on: stk.getBoundingClientRect().top < h * 1.6,
            x: wide ? 0 : r.left, y: r.top, w: wide ? bl - 32 : r.width, h: r.height, W: el.clientWidth, H: h,
          });
        }
        // footer: he peeks his head up out of the see-through strip at the very bottom
        const zone = el.querySelector('.foot-peek');
        if (zone) {
          const r = zone.getBoundingClientRect();
          const F = scrollState.foot;
          F.on = r.top < h;
          F.f = Math.min(1, Math.max(0, (h - r.top) / r.height));
          F.dy = Math.max(0, r.bottom - h);
          // where the footer's text ends on screen: he stays below it (so the links stay readable)
          const cols = el.querySelector('.foot-cols');
          F.clear = cols ? cols.getBoundingClientRect().bottom - el.getBoundingClientRect().top : 0;
          if (appRef.current) appRef.current.dataset.foot = F.on ? '1' : '';
        }
        // the white Work section covers the whole screen: no 3D shows, so the render loop can rest
        const wkr = el.querySelector('#work')?.getBoundingClientRect();
        const hidden = !!wkr && wkr.top <= 0 && wkr.bottom >= h;
        if (hidden !== scrollState.hidden) {
          scrollState.hidden = hidden;
          dispatchEvent(new CustomEvent('scene-hidden', { detail: hidden }));
        }
        // photo: opens from a small rounded square to the full frame as it comes up the screen
        const fig = sec.querySelector('.intro-fig');
        if (fig) {
          const r = Math.min(1, Math.max(0, (h - fig.getBoundingClientRect().top) / (h * 0.75)));
          fig.style.setProperty('--rv', (1 - Math.pow(1 - r, 3)).toFixed(3));
        }
      }
    });
  }, [appRef]);

  useEffect(() => () => { scrollState.p = 0; scrollState.stage = 0; scrollState.grow = 0; }, []);

  let n = 0;
  return (
    <div className="scroller" ref={ref} onScroll={onScroll}>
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
