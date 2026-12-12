import * as THREE from 'three';
import { KEYS, base, makePose } from './dance.js';
import { LEDGE_CLIP, scrollState } from '../scrollState.js';
import { BONE_DEFS } from './skeleton';
const HAND_R = BONE_DEFS.findIndex((b) => b.name === 'handR');

// ---------------------------------------------------------------------------
// Little "acts" on the landing page. After his intro he dances / breathes for a
// while, then picks one at random:
//   twerk      turns round and twerks, looking back over his shoulder
//   flip       backflip, lands, ta-da
//   ball       a ball drops in, he dribbles (with a crossover) and shoots it off the top
//   bike       walks off, rides back in on a bike, loops round the screen, hops off
//   selfie     walks up to the camera, takes it, holds it up high and waves at it (the shot
//              becomes his wide, tilted selfie looking down at him), then hands it back
// Each act is a pose (written over his dance with a weight that fades in and out),
// a root transform (walk / ride / flip) and props. Scrolling fades it all out, so he
// slides smoothly into the peek pose.
// Every act starts and ends standing at the centre, facing you.
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2;
const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const seg = (t, a, b) => ss((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const win = (t, a, b, r = 0.3) => ss((t - a) / r) * (1 - ss((t - (b - r)) / r));
function set(a, x, y, z) { a[0] = x; a[1] = y; a[2] = z; }
function setR(a, x, y, z) { a[0] = x; a[1] = -y; a[2] = -z; }
function mix(a, x, y, z, k) { a[0] += (x - a[0]) * k; a[1] += (y - a[1]) * k; a[2] += (z - a[2]) * k; }

// --------------------------------------------------------------- walking ----
// ph in radians; a = stride amount. Feet swing along his own forward axis.
const WALK_W = TAU * 1.7;          // stride rate
const WALK_V = 0.108 * WALK_W;     // ≈ ground speed that matches it (m/s)
function walk(p, ph, a = 1) {
  const s = Math.sin(ph), c = Math.cos(ph);
  p.hip[1] = -0.08 + 0.018 * a * Math.cos(2 * ph);
  set(p.footL, 0, 0.07 * a * Math.max(0, c), 0.17 * a * s);
  set(p.footR, 0, 0.07 * a * Math.max(0, -c), -0.17 * a * s);
  set(p.footLR, 0.3 * a * Math.max(0, c), 0, 0);
  set(p.footRR, 0.3 * a * Math.max(0, -c), 0, 0);
  set(p.hipR, 0.02, 0.12 * a * s, 0);
  set(p.spine, 0.04 * a, 0, 0);
  set(p.chest, 0, -0.14 * a * s, 0);
  set(p.armL, 0, -0.12 + 0.4 * a * s, -1.12);
  set(p.foreL, 0, -0.3 - 0.2 * a * Math.max(0, -s), 0);
  setR(p.armR, 0, -0.12 - 0.4 * a * s, -1.12);
  setR(p.foreR, 0, -0.3 - 0.2 * a * Math.max(0, s), 0);
}
function taDa(p, k) {
  mix(p.armL, 0, 0, 0.6, k); mix(p.foreL, 0, 0, 0.25, k);
  const r = [0, 0, -0.6]; mix(p.armR, ...r, k); mix(p.foreR, 0, 0, -0.25, k);
  p.chest[0] -= 0.14 * k; p.head[0] -= 0.12 * k;
}

// ----------------------------------------------------------------- props ----
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, clippingPlanes: [LEDGE_CLIP], ...o });
const BLACK = M('#121212');
const WHITE = M('#f1f1f1');
const _up = new THREE.Vector3(0, 1, 0);
function rod(a, b, r, mat = BLACK) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = B.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_up, d.normalize());
  return m;
}
function box(w, h, d, x, y, z, mat = BLACK) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
function noRay(o) { o.traverse((c) => { c.raycast = () => {}; c.castShadow = true; }); return o; }

// a small value-noise, for fabric wrinkles and leather pebbling
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    r += hash3(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  }
  return r * 2 - 1;
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.55 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.17;
function canvasTex(w, h, draw, color = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// bike: forward +Z, origin on the floor under the cranks. Satin black frame, chrome
// rims with spokes, knobbly tyres, chainring + chain, cranks that turn, grips, saddle, lamp.
const WHEEL_R = 0.24;
function makeBike() {
  const FRAME = M('#141414', { roughness: 0.32, metalness: 0.55 });
  const CHROME = M('#d8d8d8', { roughness: 0.18, metalness: 1 });
  const RUBBER = M('#0d0d0d', { roughness: 0.85 });
  const GRIP = M('#f0f0f0', { roughness: 0.75 });
  const g = new THREE.Group();
  const wheel = () => {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.034, 14, 64), RUBBER);
    // tread: little knobs round the tyre
    const knobs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.014, 0.05), RUBBER, 48);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a + Math.PI / 2);
      m4.compose(new THREE.Vector3(Math.cos(a) * (WHEEL_R + 0.03), Math.sin(a) * (WHEEL_R + 0.03), 0), q, s);
      knobs.setMatrixAt(i, m4);
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.03, 0.012, 8, 64), CHROME);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 16), CHROME);
    hub.rotation.x = Math.PI / 2;
    w.add(tyre, knobs, rim, hub);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, side = i % 2 ? 0.025 : -0.025;
      w.add(rod([Math.cos(a) * 0.02, Math.sin(a) * 0.02, side], [Math.cos(a + 0.3) * (WHEEL_R - 0.035), Math.sin(a + 0.3) * (WHEEL_R - 0.035), 0], 0.0025, CHROME));
    }
    w.rotation.y = Math.PI / 2; // wheel plane = his forward/up plane
    const spin = new THREE.Group(); // spins about X
    spin.add(w);
    return spin;
  };
  const rear = wheel(), front = wheel();
  rear.position.set(0, WHEEL_R, -0.46);
  front.position.set(0, WHEEL_R, 0.46);
  g.add(rear, front);
  const C = [0, WHEEL_R, 0], S = [0, 0.5, -0.19], H = [0, 0.72, 0.37];
  const tube = (a, b, r) => g.add(rod(a, b, r, FRAME));
  tube(C, S, 0.022); tube(C, H, 0.026); tube(S, [0, 0.7, 0.34], 0.02);
  for (const x of [-0.04, 0.04]) {
    tube([x, 0.49, -0.2], [x, WHEEL_R, -0.46], 0.012); // seat stays
    tube([x, WHEEL_R, -0.02], [x, WHEEL_R, -0.46], 0.012); // chain stays
    tube([x * 0.8, 0.66, 0.39], [x * 1.2, WHEEL_R, 0.46], 0.013); // fork
  }
  // head tube, stem, bars, grips
  g.add(rod([0, 0.64, 0.4], [0, 0.8, 0.355], 0.026, FRAME));
  g.add(rod([0, 0.8, 0.355], [0, 0.95, 0.33], 0.016, CHROME));
  g.add(rod([-0.27, 0.96, 0.31], [0.27, 0.96, 0.31], 0.014, CHROME));
  for (const x of [-1, 1]) g.add(rod([x * 0.2, 0.96, 0.31], [x * 0.29, 0.96, 0.31], 0.02, GRIP));
  // saddle: a soft wedge
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), M('#101010', { roughness: 0.6 }));
  saddle.scale.set(0.075, 0.028, 0.14); saddle.position.set(0, 0.53, -0.22);
  g.add(saddle, rod([0, 0.5, -0.19], [0, 0.53, -0.21], 0.012, CHROME));
  // chainring, chain, lamp
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 8, 40), CHROME);
  ring.rotation.y = Math.PI / 2; ring.position.set(-0.05, WHEEL_R, 0);
  const cog = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.007, 8, 24), CHROME);
  cog.rotation.y = Math.PI / 2; cog.position.set(-0.05, WHEEL_R, -0.46);
  g.add(ring, cog);
  g.add(rod([-0.05, WHEEL_R + 0.075, 0], [-0.05, WHEEL_R + 0.035, -0.46], 0.005, M('#3a3a3a', { metalness: 0.8, roughness: 0.4 })));
  g.add(rod([-0.05, WHEEL_R - 0.075, 0], [-0.05, WHEEL_R - 0.035, -0.46], 0.005, M('#3a3a3a', { metalness: 0.8, roughness: 0.4 })));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.05, 16), FRAME);
  lamp.rotation.x = Math.PI / 2; lamp.position.set(0, 0.86, 0.4);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, clippingPlanes: [LEDGE_CLIP] }));
  lens.position.set(0, 0.86, 0.426);
  g.add(lamp, lens);
  // cranks (turn with the pedals) + pedals
  const crank = new THREE.Group();
  crank.position.set(0, WHEEL_R, 0);
  crank.add(rod([0.07, 0, 0], [0.07, 0, 0.13], 0.011, CHROME), rod([-0.07, 0, 0], [-0.07, 0, -0.13], 0.011, CHROME));
  crank.add(rod([-0.08, 0, 0], [0.08, 0, 0], 0.014, CHROME));
  g.add(crank);
  const pedal = () => {
    const pg = new THREE.Group();
    pg.add(box(0.09, 0.018, 0.06, 0, 0, 0, M('#1a1a1a', { roughness: 0.5, metalness: 0.4 })));
    pg.add(box(0.095, 0.006, 0.012, 0, 0.01, 0.024, CHROME), box(0.095, 0.006, 0.012, 0, 0.01, -0.024, CHROME));
    return pg;
  };
  const pedals = [pedal(), pedal()];
  g.add(...pedals);
  noRay(g);
  return { g, rear, front, pedals, crank };
}

// basketball: pebbled leather (black, white seams – keeps the site's palette)
const BALL_R = 0.2;
function makeBall() {
  const seams = (g, w, h, col, lw) => {
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
    const line = (f) => { g.beginPath(); for (let i = 0; i <= 200; i++) { const [x, y] = f(i / 200); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
    line((t) => [w * 0.25, t * h]); line((t) => [w * 0.75, t * h]); // the two meridians
    line((t) => [t * w, h / 2]);                                       // equator
    for (const c of [0, 0.5, 1]) for (const sgn of [-1, 1]) {
      // the curved seams, bowing out from the poles
      line((t) => [w * c + sgn * w * 0.13 * Math.sin(Math.PI * t), t * h]);
    }
  };
  // pebbled leather: a cell pattern of little bumps, written straight into the pixels (fast)
  const pebble = (g, w, h, base, spread) => {
    const img = g.createImageData(w, h), d = img.data, S = 5; // bump spacing (px)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const cx = x / S, cy = y / S, fx = cx - Math.floor(cx) - 0.5, fy = cy - Math.floor(cy) - 0.5;
      const bumpv = 1 - Math.min(1, (fx * fx + fy * fy) * 3.2) + (hash3(Math.floor(cx), Math.floor(cy), 1) - 0.5) * 0.5;
      const v = base + spread * (bumpv - 0.5);
      const o = (y * w + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };
  const map = canvasTex(1024, 512, (g, w, h) => { pebble(g, w, h, 30, 22); seams(g, w, h, '#e9e9e9', 5); });
  const bump = canvasTex(1024, 512, (g, w, h) => { pebble(g, w, h, 128, 150); seams(g, w, h, '#000000', 8); }, false);
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: 0.62, clippingPlanes: [LEDGE_CLIP] });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 64, 40), mat));
  return noRay(g);
}

// --------------------------------------------------------------- the acts ----
// frame(t, p, A, X): p is a fresh base pose to write; A.root / A.ik / A.props to fill.
// IK targets and prop positions are in his body frame (root + facing) unless noted.
const ACTS = {
  twerk: {
    dur: 9.4,
    frame(t, p, A) {
      const turn = seg(t, 0.1, 0.9) * (1 - seg(t, 7.9, 8.7));
      p.facing = Math.PI * turn;
      if (win(t, 0, 0.95, 0.2) > 0.01 || win(t, 7.8, 8.9, 0.2) > 0.01) walk(p, WALK_W * t, 0.4);
      const k = seg(t, 0.8, 1.4) * (1 - seg(t, 7.3, 8.0));
      const w = TAU * 3.2 * t;
      const s = Math.sin(w);
      p.hip[1] = lerp(p.hip[1], -0.3 + 0.025 * Math.cos(w), k);
      p.hip[2] = lerp(p.hip[2], -0.1 - 0.035 * s, k);
      p.hipR[0] = lerp(p.hipR[0], 0.3 + 0.32 * s, k);
      p.spine[0] = lerp(p.spine[0], 0.22 - 0.3 * s, k); // upper body steady: only the hips pop
      p.chest[0] = lerp(p.chest[0], 0.12, k);
      p.footL[0] = lerp(p.footL[0], 0.12, k);
      p.footR[0] = lerp(p.footR[0], -0.12, k);
      p.knee[0] = lerp(p.knee[0], 0.3, k);
      p.armIK[0] = k;
      // looking back at you over his shoulder
      p.neck[1] = lerp(p.neck[1], 0.55, k);
      p.head[1] = lerp(p.head[1], 0.65, k);
      p.head[0] = lerp(p.head[0], -0.15, k);
    },
  },

  flip: {
    dur: 4.6,
    frame(t, p, A) {
      const T0 = 0.62, TF = 0.9, H = 1.0;
      const crouch = Math.sin(Math.PI * seg(t, 0, 0.66)) * (t < T0 ? 1 : 0) + (t < T0 ? seg(t, 0, 0.5) * 0 : 0);
      const pre = t < T0 ? seg(t, 0, 0.5) : 0;
      p.hip[1] -= 0.24 * pre;
      p.spine[0] += 0.4 * pre;
      mix(p.armL, 0, 0.7, -0.9, pre); mix(p.armR, 0, -0.7, 0.9, pre); // arms back
      const u = cl((t - T0) / TF);
      if (t > T0 && t < T0 + TF) {
        const th = -TAU * ss((u - 0.06) / 0.86);
        const y = 4 * H * u * (1 - u);
        const c = 0.85;
        A.root.rx = th;
        A.root.y = y + c * (1 - Math.cos(th));
        A.root.z = -c * Math.sin(th);
        const tuck = win(u, 0.12, 0.88, 0.16);
        mix(p.footL, 0.02, 0.42, 0.22, tuck); mix(p.footR, -0.02, 0.42, 0.22, tuck);
        mix(p.armL, 0, -0.9, -0.5, tuck); mix(p.foreL, 0, -1.4, 0, tuck);
        mix(p.armR, 0, 0.9, 0.5, tuck); mix(p.foreR, 0, 1.4, 0, tuck);
        p.spine[0] += 0.35 * tuck; p.neck[0] += 0.3 * tuck;
        if (u < 0.15) taDa(p, 1 - u / 0.15); // arms swing up on take-off
      }
      // land: absorb, then ta-da
      const land = Math.sin(Math.PI * seg(t, T0 + TF, T0 + TF + 0.6));
      p.hip[1] -= 0.22 * land; p.spine[0] += 0.3 * land;
      taDa(p, win(t, 2.2, 4.0, 0.4));
      void crouch;
    },
  },

  ball: {
    dur: 10.6,
    frame(t, p, A) {
      const b = A.ball;
      b.on = true;
      b.scale = 1;
      p.hip[1] = -0.07 - 0.1 * seg(t, 0.6, 1.4);
      p.knee[0] = 0.15;
      p.spine[0] = 0.1;
      // 1) it drops in from above, he catches it in both hands
      const TC = 0.68;
      if (t < 1.4) {
        const y = t < TC ? 3.4 - 4.9 * t * t : 1.15 - 0.08 * Math.sin(Math.PI * seg(t, TC, TC + 0.35));
        const tx = -0.46 * seg(t, 0.9, 1.4);
        b.pos.set(tx, lerp(y, 0.95, seg(t, 0.9, 1.4)), 0.4);
        A.ik.wL = A.ik.wR = 1 - seg(t, 1.1, 1.4) * 0;
        A.ik.L.set(b.pos.x + 0.22, Math.max(b.pos.y, 1.05), 0.4);
        A.ik.R.set(b.pos.x - 0.22, Math.max(b.pos.y, 1.05), 0.4);
        if (t > 0.9) A.ik.wL = 1 - seg(t, 0.95, 1.35);
        p.head[0] = -0.25 * (1 - seg(t, TC, TC + 0.3)); // watching it fall
        b.spin = 0;
        return this.after(t, p, A);
      }
      // 2) dribble right – crossover – left – crossover – back, period 0.5s
      const T = 0.5, tt = t - 1.4, n = Math.floor(tt / T), u = (tt / T) % 1;
      const end = 12; // bounces
      if (n < end) {
        // which hand: 0–5 right, 6 crossover R→L, 7–10 left, 11 crossover L→R
        const side = n < 6 ? -1 : n === 6 ? lerp(-1, 1, u) : n < 11 ? 1 : lerp(1, -1, u);
        const x = 0.46 * side;
        // pushed down from the hand it speeds up into the floor, bounces, and slows
        // as it comes back up into the hand
        const fall = 1 - Math.abs(2 * u - 1); // 0 at the hand → 1 at the floor
        const y = BALL_R + 0.75 * (1 - (0.55 * fall + 0.45 * fall * fall));
        b.pos.set(x, y, 0.48);
        b.squash = 0.14 * Math.max(0, 1 - Math.abs(u - 0.5) / 0.05); // squashes as it hits the floor
        const hy = Math.max(y + BALL_R + 0.03, 1.0); // the hand rides the ball down a little, then waits
        p.hip[1] -= 0.025 * fall; // knees pump with it
        const right = n < 6 || n === 11 ? 1 : n === 6 ? 1 - ss(u * 2) : 0;
        A.ik.wR = right; A.ik.wL = 1 - right;
        A.ik.R.set(-0.46, hy, 0.46); A.ik.L.set(0.46, hy, 0.46);
        // eyes on the ball, shoulders dip towards the dribbling hand, off hand out for balance
        p.neck[0] += 0.18 + 0.12 * fall; p.head[0] += 0.12; p.head[1] += 0.35 * side;
        p.chest[2] -= 0.1 * side; p.spine[0] += 0.12;
        if (side < 0) { mix(p.armL, 0, -0.5, -0.55, 0.8); mix(p.foreL, 0, -0.9, 0, 0.8); }
        else { mix(p.armR, 0, 0.5, 0.55, 0.8); mix(p.foreR, 0, 0.9, 0, 0.8); }
        A.ik.poleR.set(-1, -0.3, -0.4); A.ik.poleL.set(1, -0.3, -0.4);
        p.hip[0] = 0.04 * side;
        p.hip[1] -= 0.03 * (2 * u - 1) ** 2;
        p.head[0] = 0.05;
        b.spin = (u < 0.5 ? 1 : -1) * 7;
        return this.after(t, p, A);
      }
      // 3) gather, dip, shoot – it flies off the top of the screen
      const t3 = tt - end * T; // 0 at gather
      const shoot = 0.9;
      if (t3 < shoot) {
        const k = seg(t3, 0, 0.35);
        const dip = Math.sin(Math.PI * seg(t3, 0.3, shoot));
        const rise = seg(t3, 0.55, shoot);
        const bx = lerp(-0.46, 0, k), by = lerp(0.95, 1.2, k) - 0.15 * dip + 0.75 * rise, bz = lerp(0.4, 0.36, k);
        b.pos.set(bx, by, bz);
        A.ik.wL = A.ik.wR = 1;
        A.ik.L.set(bx + 0.21, by, bz); A.ik.R.set(bx - 0.21, by, bz);
        p.hip[1] -= 0.18 * dip;
        p.head[0] = -0.2 * rise;
      } else {
        const tf = t3 - shoot;
        b.pos.set(0, 1.95 + 7.5 * tf - 4.9 * tf * tf, 0.3 - 0.4 * tf);
        b.on = b.pos.y < 6 && tf < 1.4;
        const hold = 1 - seg(t3, shoot + 0.9, shoot + 1.6);
        A.ik.wL = A.ik.wR = hold;
        A.ik.L.set(0.12, 2.0, 0.32); A.ik.R.set(-0.12, 2.0, 0.32);
        p.head[0] = -0.35 * hold;
        p.handL[2] = 0.6 * hold; p.handR[2] = -0.6 * hold; // flick
      }
      b.spin = -8;
      return this.after(t, p, A);
    },
    after() {},
  },

  selfie: {
    dur: 10,
    wide: false, // the camera stays close: he walks right up to it
    frame(t, p, A, X) {
      const Z = 1.0; // how far he comes towards the camera
      // 1) walk up to the camera; 5) step back to his spot at the end
      const fwd = Math.min(Z, Math.max(0, (t - 0.25) * WALK_V * 0.9));
      const back = seg(t, 8.0, 9.4);
      A.root.z = fwd * (1 - back);
      const stride = win(t, 0.1, 1.45, 0.25) + win(t, 7.9, 9.5, 0.25);
      if (stride > 0.01) walk(p, (t < 5 ? 1 : -1) * WALK_W * t, stride * 0.8);

      // 2) reaches out with one hand and takes the phone (the camera), then holds it up and out
      const reach = seg(t, 1.2, 1.75);
      const hold = seg(t, 1.75, 2.3) * (1 - seg(t, 7.2, 8.0));
      const HOLD = [-0.56, 1.82, 0.5]; // arm right out: the phone is in this hand
      A.ik.wR = Math.max(reach * (1 - seg(t, 7.2, 8.0)), hold);
      A.ik.R.set(lerp(-0.22, HOLD[0], hold), lerp(1.7, HOLD[1], hold), lerp(0.62, HOLD[2], hold));
      A.ik.poleR.set(-1, -0.4, -0.3);
      p.spine[0] += 0.12 * reach * (1 - hold); // leans in to take it

      // 3) the camera is now his selfie: up high, wide, tilted, looking down at him.
      // While he finds the angle it makes a few small adjusting moves, then settles.
      const cw = seg(t, 1.8, 2.5) * (1 - seg(t, 7.2, 8.0));
      const wob = (a, f, o) => a * Math.sin(TAU * f * t + o); // handheld drift
      const fix = 0.5 * seg(t, 2.3, 2.85) + 0.32 * seg(t, 2.7, 3.3) + 0.18 * seg(t, 3.1, 3.8); // 0 → 1, eased overlapping nudges
      const off = 1 - fix;
      A.cam.w = cw;
      A.cam.pos.set(-0.1 + 0.12 * off + wob(0.01, 0.45, 0), 2.6 - 0.18 * off + wob(0.008, 0.55, 1), 1.45 - 0.1 * off);
      A.cam.look.set(0, 1.85 - 0.15 * off, 0.1); // above his face: with the hand at the edge this keeps his head (and hat) in frame
      A.cam.roll = 0.12 + 0.14 * off + wob(0.012, 0.35, 2);
      A.cam.fov = X.aspect < 1 ? 84 : 46; // wide on a tall phone screen; tighter on desktop so he fills it
      A.cam.edge = 1.0; // his hand right at the edge of the screen, half out of it

      // 4) looks up at it and waves; a hip pop and a head tilt for the photo
      const pose = seg(t, 2.4, 3.1) * (1 - seg(t, 7.0, 7.8));
      p.head[0] -= 0.5 * pose; p.neck[0] -= 0.2 * pose;
      p.head[1] -= 0.18 * pose; p.head[2] += 0.16 * pose;
      p.chest[0] -= 0.1 * pose;
      p.hipR[2] += 0.08 * pose;
      p.hip[1] += 0.015 * pose * Math.sin(TAU * 1.1 * t);
      const wave = seg(t, 3.3, 3.7) * (1 - seg(t, 6.4, 6.9));
      A.ik.wL = wave;
      A.ik.L.set(0.5 + 0.15 * Math.sin(TAU * 2.2 * t), 1.98 + 0.04 * Math.cos(TAU * 4.4 * t), 0.4);
      A.ik.poleL.set(1, -0.7, -0.2);
      // the photo
      A.cam.flash = t > 5.6 && t < 5.9 ? 1 - (t - 5.6) / 0.3 : 0;
    },
  },

  bike: {
    dur: 13.8,
    frame(t, p, A, X) {
      // walk right out of the shot: the wider the screen, the further (and a bit brisker)
      const out = X.out, v = Math.max(1, out / 3.4);
      if (t < 3.3) {
        const k = seg(t, 0, 0.5);
        p.facing = lerp(0, -Math.PI / 2, k);
        walk(p, WALK_W * v * t, 0.5 + 0.5 * k);
        A.root.x = -Math.min(out, Math.max(0, (t - 0.35) * WALK_V * v));
        return;
      }
      const bk = A.bike;
      bk.on = t > 3.5 && t < 13.2;
      bk.scale = t > 12.75 ? 1 + 0.12 * Math.sin(Math.PI * seg(t, 12.75, 12.9)) - seg(t, 12.85, 13.2) : 1;
      // ride: along a loop round the screen, ending at the centre
      const path = X.path;
      const u = seg(t, 3.8, 12.0) * 0.82 + cl((t - 3.8) / 8.2) * 0.18; // slows to a stop
      const P0 = path.getPointAt(Math.min(1, u), _v);
      const tg = path.getTangentAt(Math.min(1, u), _w);
      const riding = t < 12.0;
      const f = Math.atan2(tg.x, tg.z);
      const stopTurn = seg(t, 12.0, 12.6);
      p.facing = riding ? f : lerp(wrap(f), 0, stopTurn);
      A.root.x = P0.x; A.root.z = P0.z;
      bk.x = P0.x; bk.z = P0.z; bk.ry = p.facing;
      // turn the wheels by distance travelled
      const dist = u * X.pathLen;
      bk.wheel = dist / WHEEL_R;
      bk.crank = dist * 3.2;
      // on the bike: hips on the saddle, feet on the pedals, hands on the bars
      const on = 1 - seg(t, 12.6, 13.1);
      const lean = Math.max(-0.35, Math.min(0.35, (f - (this._pf ?? f)) * 6));
      this._pf = f;
      const cr = bk.crank;
      mix(p.hip, 0, -0.1, -0.22, on);
      p.spine[0] += 0.3 * on; p.chest[0] += 0.1 * on;
      p.hipR[2] = -lean * on * 0.5;
      // forward pedalling: top → front → bottom → back (the bike's forward is +Z)
      const pedal = (ph) => [0, WHEEL_R - 0.1 + 0.13 * Math.cos(ph), 0.13 * Math.sin(ph)];
      const pl = pedal(cr), pr = pedal(cr + Math.PI);
      mix(p.footL, 0.02, pl[1], pl[2], on); mix(p.footR, -0.02, pr[1], pr[2], on);
      p.knee[0] = 0.1 * on;
      A.ik.wL = A.ik.wR = on;
      A.ik.L.set(0.24, 0.98, 0.34); A.ik.R.set(-0.24, 0.98, 0.34);
      A.ik.poleL.set(1, -0.6, -0.4); A.ik.poleR.set(-1, -0.6, -0.4);
      bk.pedals = [pl, pr];
      // hop off as the bike poofs
      A.root.y = 0.16 * Math.sin(Math.PI * seg(t, 12.6, 13.1));
      p.head[1] -= 0.4 * Math.sin(Math.PI * seg(t, 5.5, 8)) * on; // looks your way on the way round
    },
  },
};
function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();

const ORDER = Object.keys(ACTS);
const Q = new URLSearchParams(location.search);

export class Acts {
  constructor() {
    this.group = new THREE.Group();
    this.bike = makeBike();
    this.ball = makeBall();
    this.group.add(this.bike.g, this.ball);
    for (const o of [this.bike.g, this.ball]) o.visible = false;
    this.p = makePose();
    this.A = {
      root: { x: 0, y: 0, z: 0, rx: 0 },
      ik: { wL: 0, wR: 0, L: new THREE.Vector3(), R: new THREE.Vector3(), poleL: new THREE.Vector3(), poleR: new THREE.Vector3() },
      ball: { on: false, pos: new THREE.Vector3(), scale: 1, spin: 0, squash: 0 },
      bike: { on: false, x: 0, z: 0, ry: 0, wheel: 0, crank: 0, scale: 1, pedals: null },
      // selfie: a camera he holds (body frame), handed to App.jsx's camera rig via scrollState.selfie
      cam: { w: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), roll: 0, fov: 34, flash: 0, edge: 0.82 },
    };
    this.forced = Q.get('act');
    this.cur = null;
    this.t = 0;
    this.wait = this.forced ? 1.2 : 3.5; // after the intro, before the first act
    this.deck = []; // shuffled acts still to play
    this.w = 0;
    this.handT = { w: [0, 0], L: new THREE.Vector3(), R: new THREE.Vector3(), poleL: new THREE.Vector3(), poleR: new THREE.Vector3() };
    this.root = { x: 0, y: 0, z: 0, rx: 0 };
    this.ballSpin = 0;
    this.lastPath = 0;
  }

  next() {
    if (this.forced && ACTS[this.forced]) return this.forced;
    if (!this.deck.length) {
      this.deck = ORDER.slice().sort(() => Math.random() - 0.5);
      if (this.deck[0] === this.last) this.deck.push(this.deck.shift());
    }
    return (this.last = this.deck.shift());
  }

  // how far left he has to go to be out of the act shot (App.jsx CameraRig: the act framing sits
  // at 1.42× the hero distance and pans up to 0.9 after him), plus room for his fur
  offX(aspect) {
    const halfW = 3.65 * Math.max(1, 0.78 / aspect) * 1.42 * Math.tan((34 * Math.PI) / 360) * aspect;
    return Math.max(3.4, halfW + 0.9 + 0.75);
  }

  // the loop he rides round, squeezed to fit narrower screens; it starts off-screen on the left
  path(aspect) {
    const sx = Math.max(0.5, Math.min(1, aspect / 1.78));
    const out = this.offX(aspect);
    if (this._path && this._sx === sx && this._out === out) return this._path;
    this._out = out;
    const pts = [[-out - 0.2, 0.35], [-1.8, 0.5], [0.2, 0.45], [1.6 * sx, -0.1], [1.5 * sx, -1.2], [0.2, -1.75], [-1.3 * sx, -1.2], [-1.1 * sx, -0.25], [-0.45, 0.08], [0, 0]];
    this._path = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    this._len = this._path.getLength();
    this._sx = sx;
    return this._path;
  }

  // dt, the dance pose to write over, ready (intro done), fade (1 at the top of the page)
  update(dt, pose, ready, fade, aspect) {
    const A = this.A;
    if (!ready) { this.w = 0; return this.idle(); }
    if (!this.cur) {
      if (fade > 0.98) this.wait -= dt;
      if (this.wait <= 0) { this.cur = this.next(); this.t = 0; }
      else return this.idle();
    }
    const act = ACTS[this.cur];
    this.t += dt;
    if (this.t >= act.dur || fade < 0.02) {
      // done (or scrolled away): back to dancing for a while
      this.cur = null;
      this.wait = this.forced ? 1.0 : 5 + Math.random() * 4;
      return this.idle();
    }
    const t = this.t;
    // reset the act's outputs
    const p = base(this.p);
    A.root.x = A.root.y = A.root.z = A.root.rx = 0;
    A.ik.wL = A.ik.wR = 0;
    A.ik.poleL.set(1, -0.35, -0.5); A.ik.poleR.set(-1, -0.35, -0.5);
    A.ball.on = A.bike.on = false;
    A.ball.squash = 0;
    A.cam.w = A.cam.flash = 0;
    this.aspect = aspect;
    act.frame(t, p, A, { path: this.path(aspect), pathLen: this._len, out: this.offX(aspect), aspect });

    const w = ss(t / 0.5) * (1 - ss((t - (act.dur - 0.6)) / 0.6)) * fade;
    this.w = w;
    for (const k of KEYS) {
      const a = pose[k], b = p[k];
      a[0] += (b[0] - a[0]) * w; a[1] += (b[1] - a[1]) * w; a[2] += (b[2] - a[2]) * w;
    }
    pose.facing += wrap(p.facing - pose.facing) * w; // the short way round
    // root: walking / riding / flipping (fades with the act, so he glides home on scroll)
    const r = this.root;
    r.x = A.root.x * w; r.y = A.root.y * w; r.z = A.root.z * w; r.rx = A.root.rx * w;
    // hands: body-frame targets → world
    const f = p.facing, cf = Math.cos(f), sf = Math.sin(f);
    const toW = (v, out) => out.set(r.x + v.x * cf + v.z * sf, r.y + v.y, r.z - v.x * sf + v.z * cf);
    const H = this.handT;
    H.w[0] = A.ik.wL * w; H.w[1] = A.ik.wR * w;
    toW(A.ik.L, H.L); toW(A.ik.R, H.R);
    H.poleL.copy(A.ik.poleL).applyAxisAngle(_up, f);
    H.poleR.copy(A.ik.poleR).applyAxisAngle(_up, f);
    pose.handT = H;
    this.fade = fade;
    // the selfie camera, in world space
    const C = A.cam, S = scrollState.selfie;
    S.w = C.w * w;
    if (S.w > 0) { toW(C.pos, S.pos); toW(C.look, S.look); S.roll = C.roll; S.fov = C.fov; }
    S.flash = C.flash * (S.w > 0.5 ? 1 : 0);
    this.wide = act.wide !== false;
    return { w, root: r, wide: this.wide };
  }

  idle() {
    scrollState.selfie.w = scrollState.selfie.flash = 0;
    this.root.x = this.root.y = this.root.z = this.root.rx = 0;
    this.handT.w[0] = this.handT.w[1] = 0;
    for (const o of [this.bike.g, this.ball]) o.visible = false;
    return { w: 0, root: this.root };
  }

  // after the pose is applied: put the props where his hands / the act say
  place(rig, camera, dt) {
    // first frames: draw every prop once, far below the floor, so their shaders compile while
    // the page is loading – not with a freeze the first time one appears
    if ((this.warm = (this.warm ?? 3) - 1) >= 0) {
      for (const o of [this.bike.g, this.ball]) { o.visible = true; o.position.set(0, -60, 0); o.frustumCulled = false; }
      return;
    }
    const A = this.A, w = this.w, fade = this.fade ?? 1;
    const live = this.cur && w > 0.001;
    const r = this.root, f = this.p.facing, cf = Math.cos(f), sf = Math.sin(f);
    const toW = (v, out) => out.set(r.x + v.x * cf + v.z * sf, r.y + v.y, r.z - v.x * sf + v.z * cf);

    // ball
    const b = this.ball;
    b.visible = !!(live && A.ball.on);
    if (b.visible) {
      toW(A.ball.pos, b.position);
      this.ballSpin += A.ball.spin * dt;
      b.rotation.set(this.ballSpin, 0.4, 0);
      const sq = A.ball.squash, s0 = Math.max(0.001, fade);
      b.scale.set(s0 * (1 + sq * 0.5), s0 * (1 - sq), s0 * (1 + sq * 0.5));
      b.position.y -= BALL_R * sq; // squashes onto the floor, not into it
    }
    // selfie: aim the camera so his (IK-posed) hand sits at the left edge of the frame and his
    // face stays in view – he's holding the phone the shot is taken on
    const S = scrollState.selfie;
    if (!(live && S.w > 0.001)) this.aimYaw = null;
    if (live && S.w > 0.001) {
      const hand = rig.bones[HAND_R].getWorldPosition(_v);
      const C = S.pos;
      const F = toW(A.cam.look, _w);
      const fw = _f.copy(F).sub(C).normalize();
      const right = _r.crossVectors(fw, _up).normalize();
      const u = _u.copy(hand).sub(C).normalize();
      const halfH = Math.atan(Math.tan((S.fov * Math.PI) / 360) * (this.aspect || 1));
      const ang = Math.atan2(u.dot(right), u.dot(fw)); // where the hand is now (− = left)
      // ease the turn (it follows the hand gently, not every jiggle of it); start from the
      // first value so the swing in doesn't snap
      const want = ang + A.cam.edge * halfH;
      this.aimYaw = this.aimYaw == null ? want : this.aimYaw + (want - this.aimYaw) * (1 - Math.exp(-dt * 3));
      fw.applyAxisAngle(_up, -this.aimYaw);                // turn so it lands at the left edge
      S.look.copy(C).addScaledVector(fw, C.distanceTo(F));
    }
    // bike
    const bk = this.bike, B = A.bike;
    bk.g.visible = !!(live && B.on);
    if (bk.g.visible) {
      bk.g.position.set(B.x * w, 0, B.z * w);
      bk.g.rotation.set(0, B.ry, 0);
      bk.rear.rotation.x = bk.front.rotation.x = B.wheel;
      bk.crank.rotation.x = B.crank - Math.PI / 2; // arms line up with the pedals
      if (B.pedals) {
        bk.pedals[0].position.set(0.17, B.pedals[0][1] + 0.1, B.pedals[0][2]);
        bk.pedals[1].position.set(-0.17, B.pedals[1][1] + 0.1, B.pedals[1][2]);
      }
      bk.g.scale.setScalar(Math.max(0.001, B.scale * fade));
    }
  }
}
