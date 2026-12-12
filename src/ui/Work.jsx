import { useEffect, useRef, useState } from 'react';

// Selected work. Left: the client list (sticky); the client in view is active and shows its
// short info. Right: each client's project images, with a title and a short line under each.
//
// Images: put them in public/work/ and set `src`, e.g. src: '/work/acme-dashboard.jpg'.
// `title` and `text` under an image are optional – leave them out for just the image.
// Any aspect ratio works – each client's images are laid out masonry-style (like Pinterest),
// each at its own natural shape. `ratio` only shapes the placeholder drawn while there is no src.
// `url` adds a "Visit site" link under the client's info.
// `frame: true` shows a phone-sized shot whole, centred on a dark panel (never cropped).
const WORK = [
  {
    client: 'Vasera',
    url: 'https://vaserahq.com',
    info: 'An education platform for schools, teachers, parents and students: results, attendance, fees and offline exams in one place.',
    meta: ['EdTech', 'Web platform', 'Dashboard'],
    shots: [
      { src: '/work/vasera-hero.webp', title: 'Get results that hit different', text: 'The landing page, with playful, tactile type that moves as you scroll.' },
      { src: '/work/vasera-finance.webp', title: 'School finance', text: 'Fee groups, collection rates and who still owes, without a spreadsheet.' },
      { src: '/work/vasera-results.webp', title: 'Results, by the weekend', text: 'Scores go in once and reach every parent when they are ready.' },
      { src: '/work/vasera-cbt.webp', title: 'Vasera CBT', text: "Computer-based exams that run on a school's own network, with no internet needed." },
      { src: '/work/vasera-goals.webp', title: "Everyone's goal looks different", text: 'One product, four audiences: schools, teachers, parents and students.' },
      { src: '/work/vasera-schools.webp', title: 'For schools', text: 'Product pages for each audience, built on one design system.' },
    ],
  },
  {
    client: 'Founder Deals',
    url: 'https://founder.deals',
    info: 'A B2B social network and marketplace where founders across iGaming, tech, fintech and Web3 connect, post and make deals.',
    meta: ['B2B marketplace', 'Social platform', 'Web app'],
    shots: [
      { src: '/work/fd-feed.webp', title: 'The feed', text: 'Updates, people to meet and featured listings on one screen.' },
      { src: '/work/fd-marketplace.webp', title: 'Marketplace', text: 'Buy and sell digital businesses: startups, licences and platforms.' },
      { src: '/work/fd-mobile.webp', frame: true, ratio: '4 / 5', title: 'On the phone', text: 'The whole marketplace, built for one hand.' },
      { src: '/work/fd-communities.webp', title: 'Communities', text: 'Groups by sector and region to join the conversation.' },
      { src: '/work/fd-events.webp', title: 'Events', text: 'Conferences and meetups across the industry.' },
      { src: '/work/fd-jobs.webp', title: 'Jobs', text: 'Roles across the industry, filtered by region and type.' },
    ],
  },
];

const parseRatio = (r) => {
  const [a, b] = String(r || '4 / 3').split('/').map(Number);
  return a > 0 && b > 0 ? a / b : 4 / 3;
};

// Masonry: images are split between the columns so the columns come out as level as possible.
// Each keeps its own shape (nothing is cropped). Real images report their shape once loaded.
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
      <div className={'shot-img' + (shot.frame ? ' framed' : '')} style={{ aspectRatio: String(ar) }}>
        {img ? (
          <img
            src={shot.src}
            alt={shot.title ? `${client}: ${shot.title}` : client}
            loading="lazy"
            onLoad={(e) => !shot.frame && onRatio?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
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
                    {w.url && <a className="work-link" href={w.url} target="_blank" rel="noreferrer">Visit site ↗</a>}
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
                  {w.url && <a className="work-link" href={w.url} target="_blank" rel="noreferrer">Visit site ↗</a>}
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
