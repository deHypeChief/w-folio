import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const NAME = 'dehypechief';
const EMAIL = 'dev.hype7@gmail.com';
const LINKS = [
  { id: 'work', label: 'Work' },
  { id: 'about', label: 'About' },
  { id: 'play', label: 'Play' },
  { id: 'contact', label: 'Contact' },
];

// The name starts huge in the middle of the screen, letters rising in one by one,
// then the whole word flies up into the nav bar and the links + mail button arrive.
export default function Nav({ view, onNav, go = true }) {
  const [stage, setStage] = useState('intro'); // intro → docked
  const [menu, setMenu] = useState(false); // phones: full-screen menu
  useEffect(() => {
    if (!menu) return;
    const k = (e) => e.key === 'Escape' && setMenu(false);
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [menu]);
  const pick = (id) => { setMenu(false); onNav(id); };
  const logo = useRef();
  const [wave, setWave] = useState(false);
  const hop = () => {
    if (stage !== 'docked' || wave) return;
    setWave(true);
    setTimeout(() => setWave(false), 900);
  };

  // scale + offset that put the docked logo in the centre of the screen at hero size
  useLayoutEffect(() => {
    const fit = () => {
      const el = logo.current;
      if (!el) return;
      const w = el.offsetWidth, h = el.offsetHeight;
      const s = Math.min(6.5, (innerWidth * 0.8) / w);
      el.style.setProperty('--hero-s', s);
      el.style.setProperty('--hero-x', `${innerWidth / 2 - (el.offsetLeft + w / 2)}px`);
      el.style.setProperty('--hero-y', `${innerHeight * 0.56 - (el.offsetTop + h / 2)}px`);
    };
    fit();
    // refit once the display font is in (it is much wider than the fallback)
    document.fonts?.load('800 26px Syne').then(fit, () => {});
    const ro = new ResizeObserver(fit);
    ro.observe(logo.current);
    addEventListener('resize', fit);
    return () => { ro.disconnect(); removeEventListener('resize', fit); };
  }, []);

  useEffect(() => {
    if (!go) return;
    const t = setTimeout(() => setStage('docked'), 3300); // name rises in, dancer jumps in, then the name docks
    return () => clearTimeout(t);
  }, [go]);
  useEffect(() => {
    const early = () => setStage('docked'); // scrolled during the intro: get out of the way
    addEventListener('page-scrolled', early, { once: true });
    return () => removeEventListener('page-scrolled', early);
  }, []);

  return (
    <>
    <nav className={'nav ' + stage + (go ? ' go' : '') + (menu ? ' menu-open' : '')}>
      <button
        ref={logo}
        className={'logo-mark' + (wave ? ' wave' : '')}
        onMouseEnter={hop}
        onClick={() => onNav('home')}
        aria-label={`${NAME} – home`}
      >
        {NAME.split('').map((c, i) => (
          <span key={i} style={{ '--i': i }}>{c}</span>
        ))}
        <sup style={{ '--i': NAME.length }}>®</sup>
      </button>

      <ul className="links">
        {LINKS.map((l, i) => (
          <li key={l.id} style={{ '--i': i }}>
            {l.id === 'contact' ? (
              <a href={`mailto:${EMAIL}`}>{l.label}</a>
            ) : (
              <button className={view === l.id ? 'on' : ''} onClick={() => onNav(l.id)}>{l.label}</button>
            )}
          </li>
        ))}
      </ul>

      <a className="mail" href={`mailto:${EMAIL}`} aria-label={`Email ${EMAIL}`}>
        <span className="mail-bg" aria-hidden="true" />
        <span className="mail-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M4 7.5l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="mail-txt">{EMAIL}</span>
      </a>

      <button className="menu-btn" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
        <i /><i />
      </button>
    </nav>

    {/* phones: the links open as a full-screen sheet instead of a floating bar */}
    <div className={'menu' + (menu ? ' open' : '')} aria-hidden={!menu} onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
      <ol>
        {LINKS.map((l, i) => (
          <li key={l.id} style={{ '--i': i }}>
            {l.id === 'contact' ? (
              <a href={`mailto:${EMAIL}`} onClick={() => setMenu(false)} tabIndex={menu ? 0 : -1}><span>0{i + 1}</span>{l.label}</a>
            ) : (
              <button className={view === l.id ? 'on' : ''} onClick={() => pick(l.id)} tabIndex={menu ? 0 : -1}><span>0{i + 1}</span>{l.label}</button>
            )}
          </li>
        ))}
      </ol>
      <a className="menu-mail" href={`mailto:${EMAIL}`} tabIndex={menu ? 0 : -1}>{EMAIL}</a>
    </div>
    </>
  );
}
