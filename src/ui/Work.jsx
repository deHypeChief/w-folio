import { useEffect, useRef, useState } from 'react';

// Selected work. Left: the client list (sticky); the client in view is active and shows its
// short info. Right: each client's project images, with a title and a short line under each.
//
// Images: put them in public/work/ and set `src`, e.g. src: '/work/acme-dashboard.jpg'.
// `title` and `text` under an image are optional – leave them out for just the image.
// Any aspect ratio works – each client's images are laid out masonry-style (like Pinterest),
// each at its own natural shape. `ratio` only shapes the placeholder drawn while there is no src.
// All names and copy below are placeholders.
const WORK = [
  {
    client: 'Company One',
    info: 'Product design and full-stack build of a customer dashboard, from research to launch.',
    meta: ['Full stack', 'UI/UX', '2025'],
    shots: [
      { src: '', ratio: '16 / 10', title: 'Customer dashboard', text: 'A single view of accounts, usage and billing — designed in Figma, built in React and Node.' },
      { src: '', ratio: '4 / 5', title: 'Mobile app', text: 'The same dashboard, reworked for one hand on a phone.' },
      { src: '', ratio: '1 / 1' },
      { src: '', ratio: '3 / 4', title: 'Onboarding', text: 'A guided first run that gets new teams set up in minutes.' },
    ],
  },
  {
    client: 'Company Two',
    info: 'Marketing site and 3D product showcase with real-time WebGL.',
    meta: ['Frontend', 'Three.js', '2024'],
    shots: [
      { src: '', ratio: '16 / 9', title: 'Interactive product showcase', text: 'A product you can spin, open and configure in the browser.' },
    ],
  },
  {
    client: 'Company Three',
    info: 'Mobile-first booking flow redesign that cut drop-off at checkout.',
    meta: ['UI/UX', 'Prototyping', '2024'],
    shots: [
      { src: '', ratio: '3 / 4', title: 'Booking flow', text: 'Fewer steps, clearer pricing, and a calmer checkout.' },
      { src: '', ratio: '4 / 3', title: 'Prototype & testing', text: 'Clickable prototypes tested with real users before a line of code.' },
      { src: '', ratio: '1 / 1', title: 'Confirmation', text: 'Everything you booked, on one screen you can screenshot.' },
    ],
  },
  {
    client: 'Company Four',
    info: 'APIs and admin tools for an internal operations platform.',
    meta: ['Backend', 'PostgreSQL', '2023'],
    shots: [
      { src: '', ratio: '4 / 5', title: 'Operations console', text: 'Admin tooling over a typed REST API, built for speed on large tables.' },
      { src: '', ratio: '16 / 10', title: 'Reports', text: 'Exports and charts the ops team runs every morning.' },
    ],
  },
];

const parseRatio = (r) => {
  const [a, b] = String(r || '4 / 3').split('/').map(Number);
  return a > 0 && b > 0 ? a / b : 4 / 3;
};

// Masonry: images are split between the columns so the columns come out as level as possible,
// and the last image in each column stretches (cropping a little) so both end on the same line –
// no gaps. Real images report their own shape once loaded.
function Group({ w, i, groupRef, start }) {
  const [cols, setCols] = useState(() => (matchMedia('(max-width: 1200px)').matches ? 1 : 2));
  const [ratios, setRatios] = useState({});
  useEffect(() => {
    const mq = matchMedia('(max-width: 1200px)');
    const on = () => setCols(mq.matches ? 1 : 2);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const n = Math.min(cols, w.shots.length);
  const hs = w.shots.map((s, k) => 1 / (ratios[k] || parseRatio(s.ratio)) + (s.title || s.text ? 0.28 : 0.06)); // image + caption, per unit width
  let columns = [{ items: w.shots.map((_, k) => k) }];
  if (n === 2) {
    // try every split into two columns (order kept) and take the most level one
    let best = null;
    for (let m = 1; m < (1 << hs.length) - 1; m++) {
      const c = [{ h: 0, items: [] }, { h: 0, items: [] }];
      hs.forEach((h, k) => { const s = c[(m >> k) & 1]; s.items.push(k); s.h += h; });
      const d = Math.abs(c[0].h - c[1].h);
      if (!best || d < best.d - 1e-6) best = { d, c };
    }
    columns = best.c;
  }
  return (
    <article className="work-group" data-i={i} ref={groupRef}>
      {columns.map((col, ci) => (
        <div className="work-col" key={ci}>
          {col.items.map((k) => (
            <Shot
              key={k}
              shot={w.shots[k]}
              client={w.client}
              n={start + k}
              ar={ratios[k] || parseRatio(w.shots[k].ratio)}
              onRatio={(r) => setRatios((o) => (o[k] === r ? o : { ...o, [k]: r }))}
            />
          ))}
        </div>
      ))}
    </article>
  );
}

function Shot({ shot, client, n, ar, onRatio }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  const [img, setImg] = useState(!!shot.src);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.2 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <figure ref={ref} className={'shot' + (on ? ' on' : '')}>
      <div className="shot-img" style={{ aspectRatio: String(ar) }}>
        {img ? (
          <img
            src={shot.src}
            alt={`${client} — ${shot.title}`}
            loading="lazy"
            onLoad={(e) => onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
            onError={() => setImg(false)}
          />
        ) : (
          <div className="shot-ph" data-n={n}>
            <span>{client}</span>
          </div>
        )}
      </div>
      {(shot.title || shot.text) && (
        <figcaption>
          {shot.title && <h4>{shot.title}</h4>}
          {shot.text && <p>{shot.text}</p>}
        </figcaption>
      )}
    </figure>
  );
}

export default function Work() {
  const [active, setActive] = useState(0);
  const groups = useRef([]);

  // the client whose projects cross the middle of the screen is the active one
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number(e.target.dataset.i));
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    groups.current.forEach((g) => g && io.observe(g));
    return () => io.disconnect();
  }, []);

  const go = (i) => groups.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  let n = 0;
  return (
    <section id="work" className="work">
      <header className="work-head">
        <p className="work-tag">( Selected work )</p>
        <h2>
          Work I've shipped,
          <span> client by client.</span>
        </h2>
      </header>

      <div className="work-grid">
        <aside className="work-side">
          <ol>
            {WORK.map((w, i) => (
              <li key={w.client} className={i === active ? 'on' : ''}>
                <button onClick={() => go(i)}>
                  <span className="work-num">1.{i}</span>
                  <span className="work-client">{w.client}</span>
                  <span className="work-arrow" aria-hidden="true">›</span>
                </button>
                <div className="work-info">
                  <div>
                    <p>{w.info}</p>
                    <ul>{w.meta.map((m) => <li key={m}>{m}</li>)}</ul>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <div className="work-main">
          {WORK.map((w, i) => {
            const start = n;
            n += w.shots.length;
            return (
              <div className="work-block" key={w.client}>
                {/* phones: each company's name and info sit right above its own work */}
                <header className="work-intro">
                  <p className="work-num">1.{i}</p>
                  <h3>{w.client}</h3>
                  <p className="work-intro-info">{w.info}</p>
                  <ul>{w.meta.map((m) => <li key={m}>{m}</li>)}</ul>
                </header>
                <Group w={w} i={i} start={start} groupRef={(el) => (groups.current[i] = el)} />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
