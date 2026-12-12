import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { music } from '../music/MusicEngine.js';
import { scrollState } from '../scrollState.js';

// Big two-row ticker behind the dancer on the landing screen (it sits under the 3D canvas, so he
// dances in front of it). Row one talks to the visitor about their brand, row two says what you
// do. The rows slide opposite ways and speed up with the beat while music plays.
// Edit the words here.
export const ROWS = [
  ['Your brand, unforgettable', 'Make them stop scrolling', "Let's make it move"],
  ['Websites', 'Products', '3D experiences', 'UI/UX', 'Built end to end'],
];
const SPEED = [38, 30]; // px per second at rest, per row

function Row({ words, outline, rowRef }) {
  // two copies of the line, so it can loop seamlessly
  const line = words.flatMap((w, i) => [<span key={'w' + i}>{w}</span>, <i key={'d' + i} className="tk-dot" />]);
  return (
    <div className={'tk-row' + (outline ? ' outline' : '')}>
      <div className="tk-track" ref={rowRef}>
        <div className="tk-copy">{line}</div>
        <div className="tk-copy">{line}</div>
      </div>
    </div>
  );
}

export default function Ticker() {
  const a = useRef(), b = useRef();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rows = [a.current, b.current];
    const x = [0, 0];
    let raf, last = performance.now(), boost = 0;
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      raf = requestAnimationFrame(loop);
      if (document.hidden || scrollState.p > 0.6) return; // off screen: skip the work
      // with music: faster, with a little push on each kick
      const o = music.out;
      const target = o.active && !o.silent ? 1.2 + 1.4 * (o.energy || 0) + 2.5 * (o.kick || 0) : 0;
      boost += (target - boost) * (1 - Math.exp(-dt * 6));
      rows.forEach((el, i) => {
        if (!el) return;
        const w = el.firstChild.offsetWidth || 1;
        x[i] = (x[i] + SPEED[i] * (1 + boost) * dt) % w;
        // row one runs left, row two right
        el.style.transform = `translate3d(${i === 0 ? -x[i] : x[i] - w}px,0,0)`;
      });
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="ticker" aria-hidden="true">
      <Row words={ROWS[0]} rowRef={a} />
      <Row words={ROWS[1]} rowRef={b} outline />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The ticker as part of the 3D world: the two rows on a wall behind him. Every camera move (the
// scroll, the bike's wide shot, the selfie) then sees them in true perspective – no flat layer
// that stays put while the shot moves. From the landing camera it reads like a page ticker.
// It fades out as you scroll on.
const FS = 240; // canvas font size (px)
function rowTexture(words, outline) {
  const c = document.createElement('canvas');
  const H = Math.round(FS * 1.15), font = `800 ${FS}px 'Inter Tight', Inter, sans-serif`;
  const g = c.getContext('2d');
  g.font = font;
  const parts = words.map((w) => w.toUpperCase());
  const pad = FS * 0.28, dot = FS * 0.16;
  g.letterSpacing = outline ? '2px' : `${-FS * 0.045}px`;
  const W = Math.ceil(parts.reduce((s, w) => s + g.measureText(w).width + pad * 2 + dot, 0));
  c.width = W; c.height = H;
  g.font = font;
  g.letterSpacing = outline ? '2px' : `${-FS * 0.045}px`;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const y = H / 2 + FS * 0.04;
  let x = pad;
  for (const w of parts) {
    if (outline) {
      // a thick stroke under a white fill: only the outer edge shows (no lines inside D, P, R…)
      g.lineWidth = 7; g.strokeStyle = '#111'; g.strokeText(w, x, y);
      g.fillStyle = '#fff'; g.fillText(w, x, y);
    } else { g.fillStyle = '#111'; g.fillText(w, x, y); }
    x += g.measureText(w).width + pad;
    g.beginPath(); g.arc(x + dot / 2, H / 2, dot / 2 - (outline ? 3 : 0), 0, Math.PI * 2);
    if (outline) { g.lineWidth = 4; g.strokeStyle = '#111'; g.stroke(); } else { g.fillStyle = '#111'; g.fill(); }
    x += dot + pad;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return { tex, aspect: W / H };
}

const WALL_Z = -2.4;   // the wall behind him
const WALL_W = 40;     // wide enough for the bike act's pan
const FOV = 34;

export function TickerWorld() {
  const { size } = useThree();
  const aspect = size.width / size.height;
  // lay the wall out so, from the landing camera, it matches the page ticker: rows ~10.5% of
  // the screen width tall (21% on phones), centred (phones: higher up, over his head)
  const L = useMemo(() => {
    const dist = 3.65 * Math.max(1, 0.78 / aspect);
    const D = dist - WALL_Z;
    const visH = 2 * D * Math.tan((FOV * Math.PI) / 360);
    const visW = visH * aspect;
    const fs = (aspect >= 1 ? 0.105 : 0.21) * visW; // font size in metres
    const yc = 0.77 + 0.62 * (D / dist);            // wall height at the middle of the screen
    const mid = aspect >= 1 ? yc + fs * 0.05 : yc + visH * 0.2;
    const step = fs * 0.96;
    return { fs, h: fs * 1.15, rows: [mid + step / 2, mid - step / 2] };
  }, [aspect]);

  const rows = useMemo(() => [0, 1].map(() => ({ mat: null, tex: null, x: 0 })), []);
  useEffect(() => {
    let dead = false;
    document.fonts.ready.then(() => { // the canvas needs the page font
      if (dead) return;
      ROWS.forEach((words, i) => {
        const r = rows[i];
        r.tex = rowTexture(words, i === 1);
        if (r.mat) { r.mat.map = r.tex.tex; r.mat.needsUpdate = true; }
      });
    });
    return () => { dead = true; rows.forEach((r) => r.tex?.tex.dispose()); };
  }, [rows]);

  const group = useRef();
  const st = useRef({ boost: 0, t: 0 });
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05), s = st.current;
    // fades in once the page is ready, and out as you scroll on
    const ready = document.querySelector('.app.ready') ? 1 : 0;
    s.t = ready ? s.t + dt : 0;
    const op = Math.min(1, Math.max(0, (s.t - 0.6) / 1.1)) * Math.max(0, 1 - scrollState.smooth * 3);
    if (group.current) group.current.visible = op > 0.002;
    if (op <= 0.002) return;
    // faster with the music, a push on each kick
    const o = music.out;
    const target = o.active && !o.silent ? 1.2 + 1.4 * (o.energy || 0) + 2.5 * (o.kick || 0) : 0;
    s.boost += (target - s.boost) * (1 - Math.exp(-dt * 6));
    rows.forEach((r, i) => {
      if (r.mat) r.mat.opacity = op;
      if (!r.tex) return;
      if (!still) r.x += (i ? -1 : 1) * 0.22 * (1 + s.boost) * dt; // metres slid
      const tile = L.h * r.tex.aspect; // metres per repeat
      r.tex.tex.repeat.x = WALL_W / tile;
      r.tex.tex.offset.x = r.x / tile;
    });
  });
  const mat = (i) => (m) => { if (m) rows[i].mat = m; };
  return (
    <group ref={group} visible={false}>
      {L.rows.map((y, i) => (
        <mesh key={'w' + i} position={[0, y, WALL_Z]} renderOrder={-2}>
          <planeGeometry args={[WALL_W, L.h]} />
          <meshBasicMaterial ref={mat(i)} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
