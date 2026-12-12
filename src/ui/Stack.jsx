import { useEffect, useRef, useState } from 'react';

// Tech stack + numbers. Left: a small tag. Right: a statement, a short line, the stack,
// then six stats that count up when they come into view.
// All numbers and copy below are placeholders – replace with your own.
const STATEMENT = "Whether it's a web app, an API or a whole product — I design it and build it, end to end.";
const LINE =
  'React, Next.js and TypeScript on the front; Node, PostgreSQL and MongoDB behind it; Figma before any of it. Picked for the job, not the hype.';
const STACK = ['React', 'Next.js', 'TypeScript', 'Three.js', 'Node.js', 'Express', 'PostgreSQL', 'MongoDB', 'Tailwind CSS', 'Figma', 'Docker', 'Git'];
const STATS = [
  { value: 40, suffix: '+', label: 'Projects delivered' },
  { value: 5, suffix: '+', label: 'Years building for the web' },
  { value: 20, suffix: '+', label: 'Clients worked with' },
  { value: 15, suffix: '+', label: 'Tools & frameworks in use' },
  { value: 98, suffix: '%', label: 'Projects shipped on time' },
  { value: 3, suffix: '', label: 'Countries worked across' },
];

function Count({ value, suffix, run }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    let raf, t0;
    const step = (t) => {
      t0 ??= t;
      const k = Math.min(1, (t - t0) / 1600);
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, value]);
  return (
    <>
      {n}
      {suffix}
    </>
  );
}

export default function Stack() {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.25 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  let d = 0;
  return (
    <section id="stack" ref={ref} className={'stack' + (on ? ' in' : '')}>
      <aside className="stack-side">
        <p className="stack-tag">/ Stack & numbers /</p>
        {/* a see-through window onto the 3D scene: the dancer is framed into it (App.jsx CameraRig) */}
        <div className="stack-win" aria-hidden="true" />
      </aside>
      <div className="stack-body">
        <h2 className="stack-statement" style={{ '--d': d++ }}>{STATEMENT}</h2>
        <p className="stack-line" style={{ '--d': d++ }}>{LINE}</p>
        <ul className="stack-list">
          {STACK.map((s) => (
            <li key={s} style={{ '--d': d++ }}>{s}</li>
          ))}
        </ul>
        <dl className="stack-stats">
          {STATS.map((s) => (
            <div key={s.label} style={{ '--d': d++ }}>
              <dt><Count value={s.value} suffix={s.suffix} run={on} /></dt>
              <dd>{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
