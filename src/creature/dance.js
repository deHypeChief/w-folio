// Procedural, beat-locked dance moves with smooth cross-fading.
// Arms are written in "left-side" terms; setR mirrors them onto the right arm.

const TAU = Math.PI * 2;
const PI = Math.PI;
export const KEYS = [
  'hip', 'hipR', 'spine', 'chest', 'neck', 'head',
  'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
  'footL', 'footLR', 'footR', 'footRR',
  'knee', // [kneesOut]
  'armIK', // [weight] hands-on-knees IK
];

export function makePose() {
  const p = { facing: 0 };
  for (const k of KEYS) p[k] = [0, 0, 0];
  return p;
}

export function base(p) {
  p.facing = 0;
  for (const k of KEYS) { p[k][0] = 0; p[k][1] = 0; p[k][2] = 0; }
  p.hip[1] = -0.07;
  set(p.armL, 0, -0.12, -1.12);
  set(p.foreL, 0, -0.3, 0);
  setR(p.armR, 0, -0.12, -1.12);
  setR(p.foreR, 0, -0.3, 0);
  return p;
}

function set(a, x, y, z) { a[0] = x; a[1] = y; a[2] = z; }
function setR(a, x, y, z) { a[0] = x; a[1] = -y; a[2] = -z; }
const pos = (x) => (x > 0 ? x : 0);
const onBeat = (b) => 0.5 + 0.5 * Math.cos(TAU * b); // 1 on each beat
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------------------------------------------------------- moves ----
// No music: just standing – slow breathing, a lazy weight shift from foot to foot,
// small fidgets with the hands. Driven by time (b is re-based to ~1 unit per second).
function idle(b, p) {
  base(p);
  const t = b / 2;
  const br = Math.sin((TAU * t) / 4.2); // breath
  const sh = Math.sin((TAU * t) / 9); // weight shift
  const fid = Math.sin((TAU * t) / 6.5 + 1.3);
  p.hip[0] = 0.03 * sh;
  p.hip[1] = -0.06 + 0.006 * br;
  set(p.hipR, 0.02, 0.05 * sh, -0.04 * sh);
  set(p.spine, 0.02 - 0.015 * br, 0, 0.03 * sh);
  set(p.chest, -0.03 * br, -0.03 * sh, 0.02 * sh);
  set(p.neck, 0.02 * br, 0, -0.02 * sh);
  set(p.armL, 0.03 * br, -0.14 + 0.04 * fid, -1.1 + 0.03 * br);
  set(p.foreL, 0, -0.34 - 0.08 * pos(fid), 0.04 * fid);
  setR(p.armR, 0.03 * br, -0.12 - 0.03 * fid, -1.1 + 0.03 * br);
  setR(p.foreR, 0, -0.3 - 0.06 * pos(-fid), 0);
  set(p.footL, 0.01, 0, 0);
  set(p.footR, -0.01, 0, 0);
  p.knee[0] = 0.04;
}

function groove(b, p) {
  base(p);
  const sw = Math.sin((PI * b) / 2);
  const bo = onBeat(b);
  const h = Math.sin(PI * b);
  const lL = pos(h) ** 2, lR = pos(-h) ** 2;
  p.hip[0] = 0.085 * sw;
  p.hip[1] = -0.08 - 0.055 * bo;
  set(p.hipR, 0.02 * bo, 0.2 * Math.sin((PI * b) / 2 + 0.6), -0.1 * sw);
  set(p.spine, 0.02, 0, 0.08 * sw);
  set(p.chest, 0.07 * bo, -0.24 * Math.sin((PI * b) / 2 + 0.6), 0.07 * sw);
  set(p.neck, 0.13 * bo - 0.05, 0, 0);
  set(p.head, 0, 0.16 * Math.sin((PI * b) / 2), -0.12 * sw);
  set(p.armL, 0, -0.35 - 0.45 * h, -0.95 + 0.14 * bo);
  set(p.foreL, 0, -1.35 - 0.25 * h, 0.1);
  set(p.handL, 0, 0, 0.3 * h);
  setR(p.armR, 0, -0.35 + 0.45 * h, -0.95 + 0.14 * bo);
  setR(p.foreR, 0, -1.35 + 0.25 * h, 0.1);
  setR(p.handR, 0, 0, -0.3 * h);
  set(p.footL, 0.03 * lL, 0.06 * lL, 0.02 * lL);
  set(p.footLR, 0.45 * lL, 0.1 * lL, 0);
  set(p.footR, -0.03 * lR, 0.06 * lR, 0.02 * lR);
  set(p.footRR, 0.45 * lR, -0.1 * lR, 0);
}

function party(b, p) {
  base(p);
  const h = Math.sin(PI * b);
  const bo = onBeat(b);
  const lL = pos(h) ** 2, lR = pos(-h) ** 2;
  p.hip[0] = 0.05 * h;
  p.hip[1] = -0.06 - 0.09 * bo;
  set(p.hipR, 0, 0.16 * h, -0.06 * h);
  set(p.spine, -0.03, 0, 0.06 * h);
  set(p.chest, -0.06 + 0.05 * bo, 0.1 * h, 0.12 * h);
  set(p.neck, 0.15 * bo - 0.1, 0, 0);
  set(p.head, -0.05, 0.1 * h, 0.18 * Math.sin(PI * b + 0.5));
  set(p.armL, 0, -0.18, 0.9 + 0.28 * h);
  set(p.foreL, 0, -0.1, 0.4 * Math.sin(PI * b + 0.9));
  set(p.handL, 0, 0, 0.55 * Math.sin(PI * b + 1.7));
  setR(p.armR, 0, -0.18, 0.9 - 0.28 * h);
  setR(p.foreR, 0, -0.1, -0.4 * Math.sin(PI * b + 0.9));
  setR(p.handR, 0, 0, -0.55 * Math.sin(PI * b + 1.7));
  set(p.footL, 0, 0.07 * lL, 0);
  set(p.footLR, 0.5 * lL, 0, 0);
  set(p.footR, 0, 0.07 * lR, 0);
  set(p.footRR, 0.5 * lR, 0, 0);
}

function twist(b, p) {
  base(p);
  const h = Math.sin(PI * b);
  const bo = onBeat(b);
  p.hip[0] = 0.025 * h;
  p.hip[1] = -0.14 - 0.035 * bo;
  set(p.hipR, 0.05, 0.55 * h, 0);
  set(p.spine, 0.04, -0.12 * h, 0);
  set(p.chest, 0.06, -0.38 * h, 0.04 * h);
  set(p.neck, 0.08 * bo, -0.06 * h, 0);
  set(p.head, 0, -0.12 * h, 0.06 * h);
  set(p.armL, 0, 0.55 * h - 0.25, -0.75);
  set(p.foreL, 0, -1.55, 0);
  setR(p.armR, 0, -0.55 * h - 0.25, -0.75);
  setR(p.foreR, 0, -1.55, 0);
  set(p.footLR, 0, 0.5 * h, 0);
  set(p.footRR, 0, 0.5 * h, 0);
}

function hype(b, p) {
  base(p);
  const h = Math.sin(PI * b);
  const lL = pos(h) ** 1.5, lR = pos(-h) ** 1.5;
  const bo = onBeat(b);
  p.hip[1] = -0.1 + 0.03 * (lL + lR) - 0.03 * bo;
  p.hip[2] = 0.02;
  set(p.hipR, 0.04, 0.12 * (lL - lR), 0.09 * (lL - lR));
  set(p.spine, 0.06, 0, -0.04 * (lL - lR));
  set(p.chest, 0.1, -0.15 * (lL - lR), -0.05 * (lL - lR));
  set(p.neck, 0.14 * bo, 0, 0);
  set(p.head, 0, 0.1 * (lL - lR), 0);
  set(p.armL, 0, -0.25 - 0.75 * lR + 0.35 * lL, -1.05);
  set(p.foreL, 0, -1.65, 0);
  set(p.handL, 0, 0, 0.2);
  setR(p.armR, 0, -0.25 - 0.75 * lL + 0.35 * lR, -1.05);
  setR(p.foreR, 0, -1.65, 0);
  setR(p.handR, 0, 0, 0.2);
  set(p.footL, 0.02, 0.22 * lL, 0.12 * lL);
  set(p.footLR, 0.55 * lL, 0, 0);
  set(p.footR, -0.02, 0.22 * lR, 0.12 * lR);
  set(p.footRR, 0.55 * lR, 0, 0);
}

function spin(b, p) {
  const cyc = ((b % 8) + 8) % 8;
  groove(b, p);
  if (cyc < 4) {
    const f = cyc / 4;
    const open = Math.sin(PI * f);
    p.facing = TAU * easeInOut(f);
    // arms open wide while turning
    p.armL[2] += (0.0 - p.armL[2]) * open * 0.9;
    p.armL[1] *= 1 - open;
    p.foreL[1] *= 1 - open * 0.8;
    p.armR[2] += (0.0 - p.armR[2]) * open * 0.9;
    p.armR[1] *= 1 - open;
    p.foreR[1] *= 1 - open * 0.8;
    p.head[0] = -0.15 * open;
    const st = Math.sin(TAU * cyc);
    p.footL[1] = 0.05 * pos(st) * open;
    p.footR[1] = 0.05 * pos(-st) * open;
  }
}

// Twerk, built from dance-tutorial mechanics (Steezy 'twerk in a squat' /
// 'hands on your knees', Serena Williams' breakdown):
//  - feet wider than shoulders, toes AND knees turned out, deep squat
//  - torso hinged forward but held still, hands resting on the knees for balance
//  - the motion is isolated in the pelvis and coupled to the knees:
//      bend knees  + anterior tilt (arch the low back, booty pops up/out)  = the POP
//      lift a little + posterior tilt (tuck the tailbone under)           = the RELEASE
//  - pops land on every 8th note; every 4th bar becomes a side-to-side shake
//    (alternating hip hikes) for variety.
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function twerk(b, p) {
  base(p);
  const u = (b * 2) % 1; // 8th-note cycle
  // fast arch (pop) over the first 30%, slower tuck (release) over the rest
  const pop = u < 0.3 ? Math.sin((u / 0.3) * (PI / 2)) : 0.5 + 0.5 * Math.cos(((u - 0.3) / 0.7) * PI);
  // side-shake bars fade in/out over a quarter beat so mode switches stay smooth
  const inBar = b % 4;
  const sw = Math.floor(b / 4) % 4 === 3 ? clamp01(inBar * 4) * clamp01((4 - inBar) * 4) : 0;
  const fw = 1 - sw;
  const a = pop * fw;
  const sh = Math.sin(TAU * 2 * b) * sw; // L/R hip hike per 8th

  p.facing = PI * 0.6; // side-on three-quarter view so the arch / pop silhouette reads

  // squat: knees bend deeper on the pop, sit back
  p.hip[0] = 0.045 * sh;
  p.hip[1] = -0.25 - 0.07 * a - 0.03 * sw * Math.abs(sh);
  p.hip[2] = -0.05 - 0.035 * a;
  p.knee[0] = 0.95; // knees track out over the toes

  // pelvis: forward hinge + anterior/posterior tilt; spine cancels the tilt (isolation)
  const tilt = (-0.14 + 0.5 * a) * fw;
  set(p.hipR, 0.72 + tilt, 0.08 * sh, 0.26 * sh);
  set(p.spine, -0.06 - tilt * 0.92, -0.06 * sh, -0.2 * sh);
  set(p.chest, -0.1, 0, -0.06 * sh);
  set(p.neck, -0.32, 0, 0);
  set(p.head, -0.18 + 0.04 * a, -0.6, 0.04 * a); // glance back over the shoulder

  // hands on knees (IK), FK fallback roughly in the same place
  p.armIK[0] = 1;
  set(p.armL, 0, -0.6, -1.2);
  set(p.foreL, 0, -0.4, 0);
  setR(p.armR, 0, -0.6, -1.2);
  setR(p.foreR, 0, -0.4, 0);

  // wide stance, toes out
  set(p.footL, 0.17, 0, 0);
  set(p.footLR, 0, 0.6, 0);
  set(p.footR, -0.17, 0, 0);
  set(p.footRR, 0, -0.6, 0);
}

// staccato "robot": snap between key poses on every beat
const R_KEYS = [
  (p) => {
    base(p);
    p.hip[1] = -0.08;
    set(p.armL, 0, 0, 0); set(p.foreL, 0, 0, 1.55);
    setR(p.armR, 0, 0, -1.25); setR(p.foreR, 0, 0, 0);
    set(p.chest, 0, 0.25, 0); set(p.head, 0, 0.55, 0);
    set(p.footLR, 0, 0.25, 0);
  },
  (p) => {
    base(p);
    p.hip[1] = -0.15;
    set(p.armL, 0, -1.45, -0.1); set(p.foreL, 0, 0, 0);
    setR(p.armR, 0, -1.45, -0.1); setR(p.foreR, 0, 0, 0);
    set(p.chest, 0.05, 0, 0); set(p.neck, 0.15, 0, 0);
  },
  (p) => {
    base(p);
    p.hip[1] = -0.08;
    set(p.armL, 0, 0, -1.25); set(p.foreL, 0, 0, 0);
    setR(p.armR, 0, 0, 0); setR(p.foreR, 0, 0, 1.55);
    set(p.chest, 0, -0.25, 0); set(p.head, 0, -0.55, 0);
    set(p.footRR, 0, -0.25, 0);
  },
  (p) => {
    base(p);
    p.hip[1] = -0.13;
    set(p.armL, 0, 0, 0); set(p.foreL, 0, 0, -1.5);
    setR(p.armR, 0, 0, 0); setR(p.foreR, 0, 0, -1.5);
    set(p.chest, 0.1, 0, 0); set(p.head, 0.25, 0, 0);
  },
];
const _ra = makePose();
const _rb = makePose();
function robot(b, p) {
  const k = Math.floor(b);
  const f = b - k;
  const n = R_KEYS.length;
  R_KEYS[((k % n) + n) % n](_ra);
  R_KEYS[(((k + 1) % n) + n) % n](_rb);
  const t = smooth(Math.min(1, f / 0.32));
  lerpPose(p, _ra, _rb, t);
  p.hip[1] += -0.02 * Math.exp(-f * 10);
}

function chill(b, p) {
  base(p);
  const s = Math.sin((PI * b) / 4);
  const br = Math.sin((PI * b) / 2);
  p.hip[0] = 0.03 * s;
  p.hip[1] = -0.07 + 0.012 * br;
  set(p.hipR, 0, 0.06 * s, -0.04 * s);
  set(p.spine, 0.02 * br, 0, 0.03 * s);
  set(p.chest, 0.03 * br, -0.05 * s, 0.03 * s);
  set(p.neck, -0.03, 0, 0);
  set(p.head, -0.04 + 0.04 * br, 0.3 * Math.sin((PI * b) / 8), -0.05 * s);
  set(p.armL, 0, -0.1 + 0.08 * s, -1.18 + 0.03 * br);
  set(p.foreL, 0, -0.35 - 0.08 * br, 0);
  setR(p.armR, 0, -0.1 - 0.08 * s, -1.18 + 0.03 * br);
  setR(p.foreR, 0, -0.35 - 0.08 * br, 0);
  set(p.footLR, 0, 0.12, 0);
  set(p.footRR, 0, -0.12, 0);
}

// ------------------------------------------------------------ more moves ----
// Conventions (see base): arm z + = raise (0 = out to the side, -1.1 = down),
// arm y - = swing forward; forearm y - = bend forward, z + = bend up.
// Feet/hip offsets are [side(+left), up, forward]; torso rotations [pitch fwd, yaw, roll].
const sharp = (x, k) => Math.pow(Math.max(0, x), k);
const frac = (x) => x - Math.floor(x);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
// Moves that alternate left / right: near each switch, ease toward the halfway-mirrored pose so
// both sides meet in the middle instead of swapping arms in one frame. f = phase in the side's
// period (0..1).
const _sw = { pose: null };
function sideSwap(p, f, w = 0.18) {
  const m = f > 1 - w ? 0.5 * smooth((f - (1 - w)) / w) : f < w ? 0.5 * (1 - smooth(f / w)) : 0;
  if (m <= 0) return;
  const q = _sw.pose || (_sw.pose = makePose());
  q.facing = p.facing;
  for (const k of KEYS) { q[k][0] = p[k][0]; q[k][1] = p[k][1]; q[k][2] = p[k][2]; }
  mirrorPose(q);
  lerpPose(p, p, q, m);
}

// side-to-side two-step, knees dip every beat, claps on 2 and 4
function bounce(b, p) {
  base(p);
  const sway = Math.sin((PI * b) / 2);
  const d = sharp(onBeat(b), 2);
  const c = Math.pow(0.5 + 0.5 * Math.cos(PI * (b - 1)), 10);
  const tap = sharp(-Math.cos(TAU * b), 1.5); // free foot taps on the "and"
  const lL = pos(-sway) * tap, lR = pos(sway) * tap;
  p.hip[0] = 0.075 * sway;
  p.hip[1] = -0.08 - 0.065 * d;
  set(p.hipR, 0.04 * d, 0.14 * sway, -0.09 * sway);
  set(p.spine, 0.03, 0, 0.05 * sway);
  set(p.chest, 0.06 * d - 0.04 * c, -0.12 * sway, 0.07 * sway);
  set(p.neck, 0.12 * d - 0.05, 0, 0);
  set(p.head, 0, 0.14 * sway, -0.07 * sway);
  set(p.armL, 0, -0.55 - 0.6 * c, -0.85 + 0.3 * c);
  set(p.foreL, 0, -1.0 - 0.55 * c, 0.1 * c);
  set(p.handL, 0, 0, 0.35 * c);
  setR(p.armR, 0, -0.55 - 0.6 * c, -0.85 + 0.3 * c);
  setR(p.foreR, 0, -1.0 - 0.55 * c, 0.1 * c);
  setR(p.handR, 0, 0, 0.35 * c);
  set(p.footL, 0.02 * lL, 0.06 * lL, 0.03 * lL);
  set(p.footLR, 0.5 * lL, 0.15, 0);
  set(p.footR, -0.02 * lR, 0.06 * lR, 0.03 * lR);
  set(p.footRR, 0.5 * lR, -0.15, 0);
}

// running man: knee lifts while the standing foot slides back, arms pull down
function shuffle(b, p) {
  base(p);
  const leg = (ph) => {
    // 2-beat cycle: first half in the air moving forward, second half sliding back
    if (ph < 0.5) {
      const t = ph * 2;
      return { z: lerp(-0.13, 0.07, smooth(t)), y: 0.2 * Math.sin(PI * t), r: 0.5 * Math.sin(PI * t) };
    }
    return { z: lerp(0.07, -0.13, (ph - 0.5) * 2), y: 0, r: 0 };
  };
  const L = leg(frac(b / 2)), R = leg(frac(b / 2 + 0.5));
  const land = sharp(onBeat(b), 3);
  const up = L.y + R.y; // a knee is up
  p.hip[1] = -0.1 - 0.06 * land + 0.02 * up;
  p.hip[2] = -0.02;
  set(p.hipR, 0.12, 0.1 * (L.y - R.y), 0.05 * (R.y - L.y));
  set(p.spine, 0.06, 0, 0);
  set(p.chest, 0.1 + 0.08 * land, -0.15 * (L.y - R.y), 0);
  set(p.neck, 0.1 * land, 0, 0);
  set(p.head, 0.05, 0, 0);
  // arms punch forward while the knee comes up, pull down on landing
  const aL = R.y * 5, aR = L.y * 5; // opposite arm to the lifted knee
  set(p.armL, 0, -0.5 - 0.6 * aL, -0.8 + 0.25 * aL);
  set(p.foreL, 0, -1.5 + 0.5 * aL, 0);
  setR(p.armR, 0, -0.5 - 0.6 * aR, -0.8 + 0.25 * aR);
  setR(p.foreR, 0, -1.5 + 0.5 * aR, 0);
  set(p.footL, 0.02, L.y, L.z);
  set(p.footLR, L.r, 0.05, 0);
  set(p.footR, -0.02, R.y, R.z);
  set(p.footRR, R.r, -0.05, 0);
}

// arm wave: a ripple runs from one hand through the chest to the other hand and back
function wave(b, p) {
  base(p);
  const u = 1 - Math.abs(1 - frac(b / 2) * 2); // ping-pong 0→1→0 over 2 beats
  const w = (s) => Math.exp(-((u * 1.3 - 0.15 - s) ** 2) / 0.012);
  const d = sharp(onBeat(b), 2);
  p.hip[0] = 0.04 * (u - 0.5);
  p.hip[1] = -0.09 - 0.03 * d;
  set(p.hipR, 0, 0.1 * (u - 0.5), 0);
  set(p.chest, -0.12 * w(0.5), 0.12 * (u - 0.5), 0.18 * (w(0.35) - w(0.65)));
  set(p.neck, 0.06 * d, 0, 0.1 * (w(0.35) - w(0.65)));
  set(p.head, 0, -0.2 * (u - 0.5), -0.12 * (w(0.35) - w(0.65)));
  set(p.armL, 0, -0.2, -0.15 + 0.45 * w(0.25) - 0.2 * w(0.12));
  set(p.foreL, 0, -0.15, 0.9 * w(0.12) - 0.55 * w(0.25));
  set(p.handL, 0, 0, 1.0 * w(0) - 0.7 * w(0.12));
  setR(p.armR, 0, -0.2, -0.15 + 0.45 * w(0.75) - 0.2 * w(0.88));
  setR(p.foreR, 0, -0.15, 0.9 * w(0.88) - 0.55 * w(0.75));
  setR(p.handR, 0, 0, 1.0 * w(1) - 0.7 * w(0.88));
  set(p.footLR, 0, 0.1, 0);
  set(p.footRR, 0, -0.1, 0);
}

// body roll: a wave down the spine (head → chest → belly → hips), knees give
function bodyroll(b, p) {
  base(p);
  const ph = PI * b; // one roll every 2 beats
  const r = (k) => Math.sin(ph - k);
  const s = Math.sin((PI * b) / 4);
  p.hip[1] = -0.11 - 0.05 * (0.5 + 0.5 * r(2.7));
  p.hip[2] = 0.045 * r(2.7);
  p.hip[0] = 0.03 * s;
  set(p.hipR, -0.22 * r(2.7), 0.1 * s, 0);
  set(p.spine, 0.2 * r(1.8), 0, 0.03 * s);
  set(p.chest, 0.24 * r(0.9), -0.1 * s, 0);
  set(p.neck, 0.22 * r(0), 0, 0);
  set(p.head, -0.12 * r(0), 0.15 * s, 0);
  // one hand slides down the body, the other floats out
  set(p.armL, 0, -0.7 + 0.15 * r(0.9), -0.85 - 0.15 * r(0.9));
  set(p.foreL, 0, -1.6, 0.25 * r(1.4));
  set(p.handL, 0, 0, -0.3);
  setR(p.armR, 0, -0.3, -0.7 + 0.12 * r(1.2));
  setR(p.foreR, 0, -0.6, 0.3 * r(1.8));
  setR(p.handR, 0, 0, 0.4 * r(2.2));
  set(p.footL, 0.02, 0, 0.03);
  set(p.footLR, 0, 0.25, 0);
  set(p.footR, -0.02, 0, -0.02);
  set(p.footRR, 0, -0.25, 0);
}

// shoulder shimmy on 8th notes, leaning in, knees soft
function shimmy(b, p) {
  base(p);
  const s = Math.sin(TAU * 2 * b);
  const d = sharp(onBeat(b), 2);
  const sway = Math.sin((PI * b) / 2);
  p.hip[0] = 0.05 * sway;
  p.hip[1] = -0.13 - 0.04 * d;
  set(p.hipR, 0.18, 0.06 * sway, -0.05 * sway);
  set(p.spine, 0.08, 0, 0);
  set(p.chest, 0.05, 0.24 * s, 0.07 * s);
  set(p.neck, -0.12, -0.12 * s, 0);
  set(p.head, -0.05, -0.08 * s + 0.12 * sway, 0);
  set(p.armL, 0, -0.35 + 0.15 * s, -0.75);
  set(p.foreL, 0, -1.45, 0.2);
  set(p.handL, 0, 0, 0.3);
  setR(p.armR, 0, -0.35 - 0.15 * s, -0.75);
  setR(p.foreR, 0, -1.45, 0.2);
  setR(p.handR, 0, 0, 0.3);
  set(p.footL, 0.05, 0, 0);
  set(p.footLR, 0, 0.3, 0);
  set(p.footR, -0.05, 0, 0);
  set(p.footRR, 0, -0.3, 0);
}

// rock out: lean in, head bangs on the beat, fist pumps up
function headbang(b, p) {
  base(p);
  const f = frac(b);
  const n = f < 0.18 ? Math.sin((f / 0.18) * (PI / 2)) : Math.cos(((f - 0.18) / 0.82) * (PI / 2)); // snap down, ease up
  const d = sharp(onBeat(b), 2);
  p.hip[1] = -0.12 - 0.05 * d;
  p.hip[2] = -0.03;
  set(p.hipR, 0.22, 0, 0);
  set(p.spine, 0.1, 0, 0);
  set(p.chest, 0.08 + 0.12 * n, 0, 0);
  set(p.neck, -0.2 + 0.55 * n, 0, 0);
  set(p.head, -0.1 + 0.3 * n, 0, 0);
  setR(p.armR, 0, -0.35, 0.95 + 0.3 * n);
  setR(p.foreR, 0, 0, 0.7 - 0.55 * n);
  setR(p.handR, 0, 0, 0.2);
  set(p.armL, 0, -0.55, -0.85 + 0.12 * n);
  set(p.foreL, 0, -1.5, 0.2);
  set(p.footL, 0.07, 0, 0);
  set(p.footLR, 0, 0.3, 0);
  set(p.footR, -0.07, 0, 0);
  set(p.footRR, 0, -0.3, 0);
}

// disco: point up and out on one beat, down across the body on the next, hand on hip
function disco(b, p) {
  base(p);
  const k = Math.floor(b);
  const f = b - k;
  const snap = 1 - Math.pow(1 - Math.min(1, f * 3.5), 3);
  const upNow = k % 2 === 0;
  const t = upNow ? snap : 1 - snap; // 1 = pointing up
  const d = sharp(onBeat(b), 2);
  p.hip[0] = -0.07 * (t * 2 - 1);
  p.hip[1] = -0.09 - 0.05 * d;
  set(p.hipR, 0.02, -0.15 * (t * 2 - 1), 0.1 * (t * 2 - 1));
  set(p.spine, 0, 0, -0.06 * (t * 2 - 1));
  set(p.chest, 0.04 - 0.08 * t, 0.15 * (1 - t), -0.1 * (t * 2 - 1));
  set(p.neck, -0.2 * t + 0.1 * (1 - t), 0, 0);
  set(p.head, -0.15 * t + 0.1 * (1 - t), -0.35 * t + 0.25 * (1 - t), 0.1 * t);
  setR(p.armR, 0, lerp(-1.0, -0.35, t), lerp(-0.85, 1.2, t));
  setR(p.foreR, 0, lerp(-0.6, 0, t), 0);
  setR(p.handR, 0, 0, lerp(0.2, -0.1, t));
  set(p.armL, 0, 0.35, -0.75); // hand on hip
  set(p.foreL, 0, -1.9, 0.2);
  set(p.handL, 0, 0, 0.3);
  set(p.footR, -0.06 * t, 0.02 * t, 0.03 * t);
  set(p.footRR, 0.35 * t, -0.35 * t, 0);
  set(p.footLR, 0, 0.2, 0);
}

// sprinkler: hand behind the head, other arm sweeps in stuttered steps and snaps back
function sprinkler(b, p) {
  base(p);
  const e = frac(b / 4) * 8; // 8ths across the bar
  const k = Math.floor(e);
  const ef = e - k;
  const stepT = 1 - Math.pow(1 - Math.min(1, ef * 4), 3);
  const pos6 = k < 6 ? k + stepT : 6 - 6 * smooth(Math.min(1, (e - 6) / 2)); // 6 ticks out, sweep back
  const sweep = -0.55 + 0.2 * pos6;
  const tick = k < 6 ? (ef < 0.06 ? smooth(ef / 0.06) : Math.exp(-(ef - 0.06) * 8)) : 0;
  p.hip[1] = -0.12 - 0.03 * tick;
  set(p.hipR, 0.04, 0.5 * sweep, 0);
  set(p.spine, 0, 0.2 * sweep, 0);
  set(p.chest, 0.02, 0.35 * sweep, 0.04);
  set(p.neck, 0, 0.15 * sweep, 0);
  set(p.head, -0.05, 0.25 * sweep, 0.08);
  set(p.armL, 0, -0.1, 0.55); // hand behind the head
  set(p.foreL, 0, 0.25, 1.85);
  set(p.handL, 0, 0, 0.4);
  setR(p.armR, 0, -1.25, -0.05 + 0.05 * tick);
  setR(p.foreR, 0, -0.1, 0);
  setR(p.handR, 0, 0, 0.3 * tick);
  set(p.footL, 0.03, 0.05, 0.06); // bent knee, toe down
  set(p.footLR, 0.6, 0.2, 0);
  set(p.footR, -0.03, 0, -0.02);
  set(p.footRR, 0, -0.15, 0);
}

// cabbage patch: fists together stir a big horizontal circle, hips circle against it
function cabbage(b, p) {
  base(p);
  const ph = PI * b;
  const c = Math.cos(ph), s = Math.sin(ph);
  const d = sharp(onBeat(b), 2);
  p.hip[0] = -0.06 * c;
  p.hip[1] = -0.12 - 0.05 * d;
  p.hip[2] = -0.04 * s;
  set(p.hipR, 0.06 + 0.06 * s, -0.12 * c, 0.05 * c);
  set(p.spine, 0.05, 0.08 * c, 0);
  set(p.chest, 0.06 - 0.05 * s, 0.25 * c, -0.05 * c);
  set(p.neck, 0.08 * d, 0, 0);
  set(p.head, 0, -0.15 * c, 0.06 * c);
  set(p.armL, 0, -1.0 - 0.3 * s - 0.25 * c, -0.55 + 0.1 * c);
  set(p.foreL, 0, -1.35 + 0.2 * c, 0.1);
  set(p.handL, 0, 0, 0.4);
  setR(p.armR, 0, -1.0 - 0.3 * s + 0.25 * c, -0.55 - 0.1 * c);
  setR(p.foreR, 0, -1.35 - 0.2 * c, 0.1);
  setR(p.handR, 0, 0, 0.4);
  set(p.footL, 0.05, 0, 0);
  set(p.footLR, 0, 0.25, 0);
  set(p.footR, -0.05, 0, 0);
  set(p.footRR, 0, -0.25, 0);
}

// rolling arms: forearms circle each other in front, every other bar "roll it up" overhead
function roll(b, p) {
  base(p);
  const ph = TAU * 2 * b;
  const bar = frac(b / 8) * 2; // 0..2 over two bars
  const up = smooth(Math.min(1, Math.max(0, (bar - 1) * 3))) * smooth(Math.min(1, Math.max(0, (2 - bar) * 3)));
  const d = sharp(onBeat(b), 2);
  p.hip[1] = -0.1 - 0.05 * d;
  set(p.hipR, 0.05, 0.08 * Math.sin((PI * b) / 2), 0);
  set(p.chest, 0.06 * d - 0.08 * up, 0.08 * Math.sin((PI * b) / 2), 0);
  set(p.neck, 0.12 * d - 0.15 * up, 0, 0);
  set(p.head, -0.15 * up, 0.12 * Math.sin((PI * b) / 2), 0);
  set(p.armL, 0, -0.9 + 0.3 * up, -0.7 + 1.35 * up);
  set(p.foreL, 0, -1.5 + 0.25 * Math.sin(ph), 0.35 * Math.cos(ph));
  setR(p.armR, 0, -0.9 + 0.3 * up, -0.7 + 1.35 * up);
  setR(p.foreR, 0, -1.5 + 0.25 * Math.sin(ph + PI), 0.35 * Math.cos(ph + PI));
  set(p.footLR, 0, 0.15, 0);
  set(p.footRR, 0, -0.15, 0);
}

// jumping jacks on the beat: wide + arms up, then narrow + arms down
function jump(b, p) {
  base(p);
  const k = Math.round(b);
  const f = b - Math.floor(b);
  const air = Math.sin(PI * f); // land on every beat
  const land = sharp(onBeat(b), 4);
  const wideAt = (n) => ((n % 2) + 2) % 2; // 1 on odd beats
  const w = lerp(wideAt(Math.floor(b)), wideAt(Math.floor(b) + 1), smooth(Math.min(1, f * 1.6)));
  p.hip[1] = -0.1 - 0.08 * land + 0.14 * air;
  set(p.hipR, 0.05 * land, 0, 0);
  set(p.chest, 0.06 * land - 0.05 * w, 0, 0);
  set(p.neck, 0.1 * land - 0.15 * w, 0, 0);
  set(p.head, -0.05 * w, 0, 0);
  set(p.armL, 0, -0.2, lerp(-1.05, 1.15, w));
  set(p.foreL, 0, 0, 0.3 * w);
  set(p.handL, 0, 0, 0.3);
  setR(p.armR, 0, -0.2, lerp(-1.05, 1.15, w));
  setR(p.foreR, 0, 0, 0.3 * w);
  setR(p.handR, 0, 0, 0.3);
  set(p.footL, 0.1 * w, 0.11 * air, 0);
  set(p.footLR, 0.4 * air, 0.3 * w, 0);
  set(p.footR, -0.1 * w, 0.11 * air, 0);
  set(p.footRR, 0.4 * air, -0.3 * w, 0);
  p.knee[0] = 0.4 * w;
  void k;
}

// salsa basic: forward break / back break on 1-2-3 … 5-6-7, Cuban hip motion, arms in frame
function salsa(b, p) {
  base(p);
  const cnt = ((b % 8) + 8) % 8;
  const k = Math.floor(cnt);
  const f = cnt - k;
  const LZ = [0.13, 0.13, 0, 0, 0, 0, 0, 0];
  const RZ = [0, 0, 0, 0, -0.13, -0.13, 0, 0];
  const tr = smooth(Math.min(1, f / 0.4));
  const prev = (k + 7) % 8;
  const lz = lerp(LZ[prev], LZ[k], tr), rz = lerp(RZ[prev], RZ[k], tr);
  const lLift = LZ[prev] !== LZ[k] ? 0.05 * Math.sin(PI * tr) : 0;
  const rLift = RZ[prev] !== RZ[k] ? 0.05 * Math.sin(PI * tr) : 0;
  const hipSide = Math.sin(PI * (cnt - 0.5)); // hips settle over the weighted foot each beat
  p.hip[0] = 0.06 * hipSide;
  p.hip[1] = -0.1 - 0.02 * Math.abs(hipSide);
  p.hip[2] = 0.4 * (lz + rz);
  set(p.hipR, 0.02, 0.18 * hipSide, -0.14 * hipSide);
  set(p.spine, -0.02, -0.06 * hipSide, 0.08 * hipSide);
  set(p.chest, -0.02, -0.1 * hipSide, 0.04 * hipSide);
  set(p.neck, -0.05, 0, 0);
  set(p.head, -0.03, 0.2 * Math.sin((PI * b) / 4), -0.04 * hipSide);
  set(p.armL, 0, -0.65, -0.6 + 0.08 * hipSide);
  set(p.foreL, 0, -1.25, 0.45);
  set(p.handL, 0, 0, 0.25);
  setR(p.armR, 0, -0.65, -0.6 - 0.08 * hipSide);
  setR(p.foreR, 0, -1.25, 0.45);
  setR(p.handR, 0, 0, 0.25);
  set(p.footL, 0.0, lLift, lz);
  set(p.footLR, 0, 0.12, 0);
  set(p.footR, 0.0, rLift, rz);
  set(p.footRR, 0, -0.12, 0);
}

// vogue: hit a new hand-framing pose on every beat, hips pop side to side
const V_KEYS = [
  (p) => { // hands frame the face
    base(p);
    set(p.armL, 0, -0.75, 0.35); set(p.foreL, 0, -1.7, 0.7); set(p.handL, 0, 0, 0.6);
    setR(p.armR, 0, -0.75, 0.35); setR(p.foreR, 0, -1.7, 0.7); setR(p.handR, 0, 0, 0.6);
    set(p.head, -0.1, 0.25, 0.1);
  },
  (p) => { // arm straight up, hand on hip
    base(p);
    set(p.armL, 0, -0.15, 1.3); set(p.foreL, 0, 0, 0); set(p.handL, 0, 0, -0.3);
    setR(p.armR, 0, 0.35, -0.75); setR(p.foreR, 0, -1.9, 0.2);
    set(p.chest, -0.05, 0, -0.12); set(p.head, -0.15, -0.3, 0);
  },
  (p) => { // forearms crossed in front of the face
    base(p);
    set(p.armL, 0, -1.0, -0.1); set(p.foreL, 0, -1.2, 0.9);
    setR(p.armR, 0, -1.0, -0.1); setR(p.foreR, 0, -1.2, 0.9);
    set(p.chest, 0.08, 0.15, 0); set(p.head, 0.1, -0.2, 0);
  },
  (p) => { // one arm out flat, other hand under the chin
    base(p);
    setR(p.armR, 0, -0.1, 0.05); setR(p.foreR, 0, 0, 0); setR(p.handR, 0, 0, 0.5);
    set(p.armL, 0, -0.9, -0.55); set(p.foreL, 0, -1.4, 0.9); set(p.handL, 0, 0, 0.4);
    set(p.chest, -0.06, 0.2, 0.06); set(p.head, -0.05, 0.4, -0.12);
  },
];
const _va = makePose();
const _vb = makePose();
function vogue(b, p) {
  const k = Math.floor(b);
  const f = b - k;
  const n = V_KEYS.length;
  V_KEYS[((k % n) + n) % n](_va);
  V_KEYS[(((k + 1) % n) + n) % n](_vb);
  const t = smooth(Math.min(1, f / 0.42));
  lerpPose(p, _va, _vb, t);
  const side = k % 2 === 0 ? 1 : -1;
  const pop = side * smooth(Math.min(1, f / 0.3)) * (1 - smooth(Math.max(0, (f - 0.75) / 0.25)));
  p.hip[0] = 0.07 * pop;
  p.hip[1] = -0.1 - 0.02 * Math.exp(-f * 8);
  set(p.hipR, 0.02, 0.15 * pop, -0.16 * pop);
  p.spine[2] = 0.1 * pop;
  set(p.footL, 0.02, 0, 0.02);
  set(p.footLR, 0.15 * pos(-pop), 0.2, 0);
  set(p.footR, -0.02, 0, -0.02);
  set(p.footRR, 0.15 * pos(pop), -0.2, 0);
}

// slow-song crowd sway: arms up, swaying together
function sway(b, p) {
  base(p);
  const s = Math.sin((PI * b) / 2);
  const s2 = Math.sin((PI * b) / 2 - 0.5);
  const d = 0.5 + 0.5 * Math.cos(TAU * b);
  p.hip[0] = 0.06 * s;
  p.hip[1] = -0.08 - 0.02 * d;
  set(p.hipR, 0, 0.06 * s, -0.08 * s);
  set(p.spine, 0, 0, 0.06 * s);
  set(p.chest, -0.03, 0, 0.1 * s2);
  set(p.neck, -0.12, 0, 0.05 * s2);
  set(p.head, -0.1, 0.1 * s, -0.12 * s2);
  set(p.armL, 0, -0.25, 1.0 + 0.18 * s2);
  set(p.foreL, 0, 0, 0.25 - 0.15 * s2);
  set(p.handL, 0, 0, 0.35 * s2);
  setR(p.armR, 0, -0.25, 1.0 - 0.18 * s2);
  setR(p.foreR, 0, 0, 0.25 + 0.15 * s2);
  setR(p.handR, 0, 0, -0.35 * s2);
  set(p.footLR, 0, 0.12, 0);
  set(p.footRR, 0, -0.12, 0);
}

// glide: one heel pops up while the other foot slides back flat, switching every beat
function glide(b, p) {
  base(p);
  const k = Math.floor(b);
  const f = b - k;
  const leftUp = k % 2 === 0;
  const rise = 1 - Math.pow(1 - Math.min(1, f * 5), 2); // heel pops up at the beat
  const pop = rise * (1 - smooth(Math.max(0, (f - 0.82) / 0.18))); // and settles before the switch
  const slide = lerp(0.06, -0.12, smooth(f)); // flat foot glides back
  const upFoot = { y: 0.03 * pop, z: lerp(-0.12, 0.06, rise), r: 0.75 * pop };
  const sd = (leftUp ? 1 : -1) * (f < 0.25 ? -1 + 2 * smooth(f / 0.25) : 1); // side, eased over
  const flat = { y: 0.0, z: slide, r: 0 };
  const L = leftUp ? upFoot : flat, R = leftUp ? flat : upFoot;
  p.hip[0] = -0.03 * sd;
  p.hip[1] = -0.09 - 0.02 * pop;
  p.hip[2] = -0.03;
  set(p.hipR, 0.06, 0.06 * sd, 0.05 * sd);
  set(p.spine, 0.04, 0, 0);
  set(p.chest, 0.06, 0, 0);
  set(p.neck, 0.05 + 0.08 * Math.exp(-f * 6), 0, 0);
  set(p.head, 0.05, 0.25, 0);
  set(p.armL, 0, -0.3 - 0.2 * sd, -0.95);
  set(p.foreL, 0, -1.1, 0.25);
  set(p.handL, 0, 0, 0.5);
  setR(p.armR, 0, -0.3 + 0.2 * sd, -0.95);
  setR(p.foreR, 0, -1.1, 0.25);
  setR(p.handR, 0, 0, 0.5);
  set(p.footL, 0.0, L.y, L.z);
  set(p.footLR, L.r, 0.05, 0);
  set(p.footR, 0.0, R.y, R.z);
  set(p.footRR, R.r, -0.05, 0);
}

// fist pumps overhead, alternating arms on every beat
function pump(b, p) {
  base(p);
  const k = Math.floor(b);
  const f = b - k;
  const hit = f < 0.15 ? f / 0.15 : 1 - smooth((f - 0.15) / 0.85); // punch up fast, return slower
  const left = k % 2 === 0;
  const hL = left ? hit : 0, hR = left ? 0 : hit;
  const d = sharp(onBeat(b), 2);
  p.hip[0] = 0.04 * (hL - hR);
  p.hip[1] = -0.1 - 0.06 * d;
  set(p.hipR, 0.04, 0.12 * (hR - hL), 0.08 * (hR - hL));
  set(p.chest, 0.05 - 0.08 * (hL + hR), -0.18 * (hL - hR), 0.08 * (hR - hL));
  set(p.neck, 0.12 * d - 0.1, 0, 0);
  set(p.head, -0.1 * (hL + hR), 0.1 * (hL - hR), 0);
  set(p.armL, 0, -0.45, lerp(0.15, 1.3, hL));
  set(p.foreL, 0, -0.2, lerp(1.6, 0.1, hL));
  set(p.handL, 0, 0, 0.2);
  setR(p.armR, 0, -0.45, lerp(0.15, 1.3, hR));
  setR(p.foreR, 0, -0.2, lerp(1.6, 0.1, hR));
  setR(p.handR, 0, 0, 0.2);
  set(p.footL, 0.04, 0.04 * hR, 0);
  set(p.footLR, 0.3 * hR, 0.2, 0);
  set(p.footR, -0.04, 0.04 * hL, 0);
  set(p.footRR, 0.3 * hL, -0.2, 0);
}

// mirror a pose left↔right (used so asymmetric moves alternate sides)
const _mt = [0, 0, 0];
function swapArm(p, a, b) {
  for (let j = 0; j < 3; j++) _mt[j] = p[a][j];
  p[a][0] = p[b][0]; p[a][1] = -p[b][1]; p[a][2] = -p[b][2];
  p[b][0] = _mt[0]; p[b][1] = -_mt[1]; p[b][2] = -_mt[2];
}
export function mirrorPose(p) {
  p.facing = -p.facing;
  p.hip[0] = -p.hip[0];
  for (const k of ['hipR', 'spine', 'chest', 'neck', 'head']) { p[k][1] = -p[k][1]; p[k][2] = -p[k][2]; }
  swapArm(p, 'armL', 'armR');
  swapArm(p, 'foreL', 'foreR');
  swapArm(p, 'handL', 'handR');
  for (let j = 0; j < 3; j++) _mt[j] = p.footL[j];
  set(p.footL, -p.footR[0], p.footR[1], p.footR[2]);
  set(p.footR, -_mt[0], _mt[1], _mt[2]);
  for (let j = 0; j < 3; j++) _mt[j] = p.footLR[j];
  set(p.footLR, p.footRR[0], -p.footRR[1], -p.footRR[2]);
  set(p.footRR, _mt[0], -_mt[1], -_mt[2]);
}

// --------------------------------------------------------- Afro moves ----
// Mechanics from dance write-ups (The Native's guide to 2010s African dances) plus the
// common way each is done in videos. Moves that alternate sides are written for the
// left and mirrored for the right.

// Zanku / legwork: bent back, rolling shoulders, foot stomps; every other bar ends on the
// "gbese" kick, the bars between end with a big generator-rope pull.
function zanku(b, p) {
  base(p);
  const bar = frac(b / 4) * 4;
  const kickBar = Math.floor(b / 4) % 2 === 0;
  const env = (c, w) => (bar > c - w && bar <= c ? Math.sin((PI * (bar - (c - w))) / w) : 0);
  const upL = env(1, 0.45), upR = env(2, 0.45); // foot comes up just before its stomp
  const stomp = sharp(onBeat(b), 3);
  const kt = bar >= 2.55 && bar < 3.95 ? (bar - 2.55) / 1.4 : -1;
  const kick = kt >= 0 && kickBar ? Math.sin(PI * Math.min(1, kt * 1.6)) * (kt < 0.62 ? 1 : 1 - smooth((kt - 0.62) / 0.38)) : 0;
  const pull = kt >= 0 && !kickBar ? (kt < 0.25 ? smooth(kt / 0.25) : 1 - smooth((kt - 0.25) / 0.75)) : 0;
  const roll = TAU * b;
  p.hip[1] = -0.15 - 0.05 * stomp + 0.04 * kick;
  p.hip[2] = -0.02 - 0.04 * kick;
  set(p.hipR, 0.3 - 0.35 * kick, -0.25 * pull, 0);
  set(p.spine, 0.14 - 0.1 * kick, -0.15 * pull, 0.05 * Math.sin(roll));
  set(p.chest, 0.1 + 0.05 * stomp, 0.14 * Math.sin(roll) - 0.35 * pull, 0.1 * Math.cos(roll));
  set(p.neck, -0.3 + 0.1 * stomp - 0.15 * kick, 0, 0);
  set(p.head, 0, -0.1 * Math.sin(roll) + 0.3 * pull, 0.06 * Math.cos(roll));
  const shL = 0.18 * Math.sin(roll), shR = 0.18 * Math.sin(roll + PI); // shoulder rolls
  set(p.armL, 0, -0.5 - 0.4 * kick, lerp(-0.85 + shL, 1.15, kick));
  set(p.foreL, 0, lerp(-1.3, -0.1, kick), 0.15);
  set(p.handL, 0, 0, 0.3);
  setR(p.armR, 0, lerp(lerp(-0.5, -1.25, 0), 0.55, pull) - 0.4 * kick, lerp(lerp(-0.85 + shR, 1.15, kick), 0.55, pull));
  setR(p.foreR, 0, lerp(lerp(-1.3, -0.1, kick), -1.2, pull), 0.15);
  setR(p.handR, 0, 0, 0.3);
  set(p.footL, 0.05, 0.12 * upL + 0.12 * kick, 0.02 * upL + 0.24 * kick);
  set(p.footLR, 0.35 * upL - 0.5 * kick, 0.35, 0);
  set(p.footR, -0.05, 0.12 * upR, 0.02 * upR);
  set(p.footRR, 0.35 * upR, -0.35, 0);
  p.knee[0] = 0.35;
}

// Shaku shaku: hunched and loose, feet shuffle side to side, wrists "tied" together in
// front swinging diagonally, hands flicking, shoulders shrugging on the beat.
function shaku(b, p) {
  base(p);
  const s = Math.sin(PI * b);
  const d = sharp(onBeat(b), 2);
  const shuf = Math.sin(PI * b - 0.6);
  p.hip[0] = 0.05 * shuf;
  p.hip[1] = -0.17 - 0.04 * d;
  set(p.hipR, 0.32, 0.12 * shuf, -0.06 * shuf);
  set(p.spine, 0.2, 0, 0.06 * s);
  set(p.chest, 0.12 - 0.05 * d, -0.15 * s, 0.1 * s);
  set(p.neck, -0.38, 0.1 * s, 0);
  set(p.head, 0.05, -0.12 * s, 0.14 * Math.sin(PI * b + 0.8));
  const flick = 0.55 * Math.sin(TAU * 2 * b);
  set(p.armL, 0, -1.05, -0.55 + 0.42 * s + 0.12 * d);
  set(p.foreL, 0, -1.15, 0.25 + 0.2 * s);
  set(p.handL, 0, 0, flick);
  setR(p.armR, 0, -1.05, -0.55 - 0.42 * s + 0.12 * d);
  setR(p.foreR, 0, -1.15, 0.25 - 0.2 * s);
  setR(p.handR, 0, 0, -flick);
  const sl = pos(s), sr = pos(-s);
  set(p.footL, 0.07 * sl, 0.03 * sl, -0.03 * sl);
  set(p.footLR, 0.25 * sl, 0.4 * sl, 0);
  set(p.footR, -0.07 * sr, 0.03 * sr, -0.03 * sr);
  set(p.footRR, 0.25 * sr, -0.4 * sr, 0);
  p.knee[0] = 0.3;
}

// Gwara gwara: knee comes up and the leg rolls out to the side while the same arm sweeps
// up over the head and back down; alternate sides every 2 beats.
function gwaraLeft(t, b, p) {
  base(p);
  const up = Math.sin(PI * Math.min(1, t * 1.3));
  const arc = Math.sin(PI * t);
  p.hip[0] = -0.05 * up;
  p.hip[1] = -0.1 - 0.04 * sharp(onBeat(b), 2);
  set(p.hipR, 0.05, 0.3 * arc, -0.1 * up);
  set(p.spine, 0, 0.1 * arc, -0.1 * up);
  set(p.chest, -0.06 * arc, 0.15 * arc, -0.12 * arc);
  set(p.neck, -0.12 * arc, 0, 0);
  set(p.head, -0.1 * arc, 0.35 * arc, 0.1 * arc);
  set(p.armL, 0, lerp(-0.7, lerp(-0.7, 0.4, t), smooth(Math.min(1, arc * 2.5))), -1.0 + 2.25 * Math.pow(arc, 1.2));
  set(p.foreL, 0, -0.3 * (1 - arc), 0.25 * arc);
  set(p.handL, 0, 0, 0.4 * arc);
  setR(p.armR, 0, 0.25, -0.95 + 0.25 * arc);
  setR(p.foreR, 0, -0.7, 0);
  set(p.footL, 0.13 * Math.sin(PI * Math.min(1, t * 1.1)), 0.22 * up, 0.1 * Math.sin(PI * t) - 0.04 * Math.sin(TAU * t));
  set(p.footLR, 0.3 * up, 0.9 * arc, 0);
  set(p.footR, -0.02, 0, 0);
  set(p.footRR, 0, -0.2, 0);
  p.knee[0] = 0.7 * up;
}
function gwara(b, p) {
  const cyc = frac(b / 4) * 4;
  gwaraLeft((cyc % 2) / 2, b, p);
  if (cyc >= 2) mirrorPose(p);
  sideSwap(p, (cyc % 2) / 2);
}

// Azonto: bouncy knees on 8ths, hips push forward/back, hands act out everyday things —
// steering, phone call, scrubbing, boxing — a new one every bar.
const _az = makePose();
function azonto(b, p) {
  const g = Math.floor(b / 4) % 4, fb = frac(b / 4) * 4;
  azontoG(b, p, g);
  if (fb < 0.5) { // the new gesture eases in over half a beat
    azontoG(b, _az, (g + 3) % 4);
    lerpPose(p, _az, p, smooth(fb / 0.5));
  }
}
function azontoG(b, p, g) {
  base(p);
  const e8 = sharp(Math.cos(TAU * 2 * b), 2);
  const push = Math.sin(TAU * b);
  const step = Math.sin(PI * b);
  p.hip[1] = -0.12 - 0.04 * e8;
  p.hip[2] = 0.03 * push;
  set(p.hipR, -0.12 * push + 0.05, 0.1 * step, 0);
  set(p.spine, 0.06 * push, 0, 0);
  set(p.chest, 0.05, -0.1 * step, 0.04 * step);
  set(p.neck, 0.05 * e8, 0, 0);
  const w = Math.sin((PI * b) / 2);
  if (g === 0) { // steering wheel
    set(p.armL, 0, -1.15, -0.45 + 0.3 * w); set(p.foreL, 0, -1.0, 0.3);
    setR(p.armR, 0, -1.15, -0.45 - 0.3 * w); setR(p.foreR, 0, -1.0, 0.3);
    set(p.chest, 0.05, 0.12 * w, 0.06 * w); set(p.head, 0, 0.2 * w, 0);
  } else if (g === 1) { // phone at the ear, other hand gesturing
    set(p.armL, 0, -0.35, -0.15); set(p.foreL, 0, -0.65, 1.95); set(p.handL, 0, 0, 0.4);
    setR(p.armR, 0, -0.9 - 0.3 * step, -0.65); setR(p.foreR, 0, -0.9, 0.3 + 0.3 * e8);
    set(p.head, 0.05, 0.2, 0.22);
  } else if (g === 2) { // scrubbing circles
    const ph = TAU * 2 * b;
    set(p.armL, 0, -1.05 + 0.18 * Math.sin(ph), -0.6 + 0.18 * Math.cos(ph)); set(p.foreL, 0, -1.2, 0.2);
    setR(p.armR, 0, -1.05 + 0.18 * Math.sin(ph + PI), -0.6 + 0.18 * Math.cos(ph + PI)); setR(p.foreR, 0, -1.2, 0.2);
    set(p.head, 0.12, 0, 0);
  } else { // boxing jabs
    const k = Math.floor(b);
    const f = b - k;
    const jab = f < 0.15 ? smooth(f / 0.15) : 1 - smooth(Math.min(1, (f - 0.15) / 0.6));
    const jl = k % 2 === 0 ? jab : 0, jr = k % 2 === 0 ? 0 : jab;
    set(p.armL, 0, lerp(-0.6, -1.5, jl), -0.55 + 0.4 * jl); set(p.foreL, 0, lerp(-1.9, -0.05, jl), 0.2);
    setR(p.armR, 0, lerp(-0.6, -1.5, jr), -0.55 + 0.4 * jr); setR(p.foreR, 0, lerp(-1.9, -0.05, jr), 0.2);
    set(p.chest, 0.1, 0.25 * (jr - jl), 0); set(p.head, 0.05, 0, 0);
  }
  const sl = pos(step), sr = pos(-step);
  set(p.footL, 0, 0.05 * sl, 0.03 * sl);
  set(p.footLR, 0.35 * sl, 0.15, 0);
  set(p.footR, 0, 0.05 * sr, 0.03 * sr);
  set(p.footRR, 0.35 * sr, -0.15, 0);
}

// Shoki: bend down, rise slowly while the chest pumps, then toss the hands away with a
// sharp head turn; alternates the toss side.
function shokiLeft(c, b, p) {
  base(p);
  const bend = c < 0.25 ? smooth(c / 0.25) : c < 1.4 ? 1 - smooth((c - 0.25) / 1.15) : 0;
  const toss = c >= 1.4 ? Math.sin((PI * (c - 1.4)) / 0.6) : 0;
  const pump = c > 0.25 && c < 1.4 ? Math.sin(TAU * 2 * c) * (1 - bend) : 0;
  p.hip[1] = -0.1 - 0.12 * bend;
  p.hip[2] = -0.04 * bend;
  set(p.hipR, 0.15 + 0.35 * bend, 0.15 * toss, 0);
  set(p.spine, 0.25 * bend, 0.1 * toss, 0);
  set(p.chest, 0.15 * bend - 0.1 * toss + 0.08 * pump, 0.25 * toss, 0);
  set(p.neck, 0.2 * bend - 0.2 * toss, 0, 0);
  set(p.head, 0, 0.5 * toss, 0.1 * toss);
  const rise = c < 0.25 ? 1 - smooth(c / 0.25) : c < 1.4 ? smooth((c - 0.25) / 1.15) : 1;
  set(p.armL, 0, lerp(-0.95, -0.2, toss), lerp(lerp(-0.95, -0.6, rise), 0.25, toss));
  set(p.foreL, 0, lerp(lerp(-0.8, -1.6, rise), 0, toss), 0.2);
  set(p.handL, 0, 0, lerp(0.3, -0.6, toss));
  setR(p.armR, 0, lerp(-0.95, -0.7, toss), lerp(-0.95, -0.6, rise) - 0.2 * toss);
  setR(p.foreR, 0, lerp(-0.8, -1.6, rise), 0.2);
  set(p.footL, 0.05, 0, 0);
  set(p.footLR, 0, 0.25, 0);
  set(p.footR, -0.05, 0, 0);
  set(p.footRR, 0, -0.25, 0);
  p.knee[0] = 0.3 * bend;
}
function shoki(b, p) {
  const c = frac(b / 2) * 2;
  shokiLeft(c, b, p);
  if (Math.floor(b / 2) % 2 === 1) mirrorPose(p);
  sideSwap(p, c / 2);
}

// Sekem: one hand in front, one behind the back, gliding sideways by swivelling the feet
// heel-toe; the glide changes direction every 2 bars.
function sekem(b, p) {
  base(p);
  const dir = Math.sin((PI * b) / 8);
  const sw = Math.sin(TAU * 2 * b);
  const d = sharp(onBeat(b), 2);
  p.hip[0] = 0.08 * dir;
  p.hip[1] = -0.11 - 0.03 * d;
  set(p.hipR, 0.06, 0.15 * dir, -0.06 * dir);
  set(p.spine, 0.04, 0, -0.05 * dir);
  set(p.chest, 0.05, 0.2, 0.05 * dir);
  set(p.neck, 0.05 * d, 0, 0);
  set(p.head, 0, 0.3 + 0.1 * dir, 0.05);
  set(p.armL, 0, -1.0, -0.75 + 0.06 * d); // hand in front
  set(p.foreL, 0, -1.1, 0.25);
  set(p.handL, 0, 0, 0.35);
  setR(p.armR, 0, 0.6, -0.95); // hand behind the back
  setR(p.foreR, 0, -1.4, -0.1);
  set(p.footL, 0.02 * dir, 0, 0);
  set(p.footLR, 0, 0.45 * sw, 0);
  set(p.footR, 0.02 * dir, 0, 0);
  set(p.footRR, 0, -0.45 * sw, 0);
}

// ------------------------------------------------------- TikTok moves ----
// "Woah": snap into a crouched, twisted fist pose on the hit and hold it, alternating sides.
const _wa = makePose();
const _wb = makePose();
function woahHit(p) {
  base(p);
  p.hip[0] = 0.05;
  p.hip[1] = -0.2;
  set(p.hipR, 0.08, 0.25, -0.08);
  set(p.spine, 0.06, 0.12, 0);
  set(p.chest, 0.1, 0.35, 0.06);
  set(p.neck, 0.1, 0, 0);
  set(p.head, 0.12, -0.35, 0.12);
  set(p.armL, 0, 0.25, -0.35);
  set(p.foreL, 0, -1.65, 0.25);
  set(p.handL, 0, 0, 0.3);
  setR(p.armR, 0, -1.35, -0.3);
  setR(p.foreR, 0, -1.45, 0.3);
  setR(p.handR, 0, 0, 0.3);
  set(p.footL, 0.06, 0, 0);
  set(p.footLR, 0, 0.35, 0);
  set(p.footR, -0.06, 0, 0);
  set(p.footRR, 0, -0.35, 0);
  p.knee[0] = 0.4;
}
function woah(b, p) {
  const f = frac(b / 2) * 2;
  const hit = f < 0.12 ? smooth(f / 0.12) : f < 1.35 ? 1 : 1 - smooth((f - 1.35) / 0.65);
  bounce(b, _wa);
  woahHit(_wb);
  lerpPose(p, _wa, _wb, hit);
  p.hip[1] -= 0.03 * Math.sin(PI * Math.min(1, f * 4)); // drop into it
  if (Math.floor(b / 2) % 2 === 1) mirrorPose(p);
  sideSwap(p, f / 2);
}

// "Shoot": knee lifts while the opposite arm shoots down and forward, every beat.
function shootLeft(f, b, p) {
  base(p);
  const lift = f < 0.22 ? smooth(f / 0.22) : 1 - smooth((f - 0.22) / 0.78);
  p.hip[1] = -0.09 - 0.04 * (1 - lift) * sharp(onBeat(b), 2) + 0.02 * lift;
  set(p.hipR, 0.1, -0.15 * lift, 0.05 * lift);
  set(p.spine, 0.06, 0, 0);
  set(p.chest, 0.08 + 0.06 * lift, -0.25 * lift, 0);
  set(p.neck, 0.05, 0, 0);
  set(p.head, 0.08 * lift, -0.25 * lift, 0);
  setR(p.armR, 0, -0.75 - 0.35 * lift, lerp(-0.85, -0.5, lift));
  setR(p.foreR, 0, lerp(-0.6, -0.05, lift), 0);
  setR(p.handR, 0, 0, -0.6 * lift);
  set(p.armL, 0, 0.15 + 0.15 * lift, -0.6 + 0.55 * lift);
  set(p.foreL, 0, -1.3, 0.5 * lift);
  set(p.footL, 0.02, 0.24 * lift, 0.14 * lift);
  set(p.footLR, 0.55 * lift, 0.1, 0);
  set(p.footR, -0.02, 0, 0);
  set(p.footRR, 0, -0.15, 0);
}
function shoot(b, p) {
  const k = Math.floor(b);
  shootLeft(b - k, b, p);
  if (k % 2 === 1) mirrorPose(p);
  sideSwap(p, b - k, 0.22);
}

// Griddy: up on the toes tapping heels back, arms swinging big and opposite; every
// 4th bar hands go up to the eyes like goggles.
function griddy(b, p) {
  base(p);
  const s = Math.sin(PI * b);
  const tapL = sharp(s, 1.5), tapR = sharp(-s, 1.5);
  const gog = Math.floor(b / 4) % 4 === 3 ? Math.min(1, frac(b / 4) * 4 * 3) * Math.min(1, (4 - frac(b / 4) * 4) * 3) : 0;
  const d = sharp(onBeat(b), 2);
  p.hip[1] = -0.1 - 0.05 * d;
  set(p.hipR, 0.18, 0.12 * s * (1 - gog), 0);
  set(p.spine, 0.1, 0, 0);
  set(p.chest, 0.08, -0.2 * s * (1 - gog), 0);
  set(p.neck, -0.05 + 0.1 * gog, 0, 0);
  set(p.head, 0.05 + 0.1 * gog, 0, 0);
  const swing = 0.75 * s * (1 - gog);
  set(p.armL, 0, lerp(-0.35 + swing, -0.95, gog), lerp(-0.85, -0.25, gog));
  set(p.foreL, 0, lerp(-1.3, -1.95, gog), lerp(0.1, 1.15, gog));
  set(p.handL, 0, 0, 0.3 + 0.4 * gog);
  setR(p.armR, 0, lerp(-0.35 - swing, -0.95, gog), lerp(-0.85, -0.25, gog));
  setR(p.foreR, 0, lerp(-1.3, -1.95, gog), lerp(0.1, 1.15, gog));
  setR(p.handR, 0, 0, 0.3 + 0.4 * gog);
  set(p.footL, 0.03, 0.09 * tapL, -0.11 * tapL);
  set(p.footLR, -0.25 * tapL + 0.25 * tapR, 0.1, 0);
  set(p.footR, -0.03, 0.09 * tapR, -0.11 * tapR);
  set(p.footRR, -0.25 * tapR + 0.25 * tapL, -0.1, 0);
}

// TikTok-style arm choreo: a new crisp arm shape on every 8th note over a light bounce.
const T_ARMS = [
  (p) => { setR(p.armR, 0, -1.4, 0.1); setR(p.foreR, 0, 0, 0); set(p.armL, 0, -0.5, -0.9); set(p.foreL, 0, -1.4, 0.2); },
  (p) => { set(p.armL, 0, -1.0, -0.45); set(p.foreL, 0, -1.9, 0.2); setR(p.armR, 0, -1.0, -0.45); setR(p.foreR, 0, -1.9, 0.2); },
  (p) => { set(p.armL, 0, -0.3, 0.1); set(p.foreL, 0, -0.2, 1.6); setR(p.armR, 0, -0.3, 0.1); setR(p.foreR, 0, -0.2, 1.6); },
  (p) => { setR(p.armR, 0, -0.9, -0.5); setR(p.foreR, 0, -1.6, 1.1); set(p.armL, 0, 0.35, -0.75); set(p.foreL, 0, -1.9, 0.2); },
  (p) => { set(p.armL, 0, -0.3, 1.05); set(p.foreL, 0, 0, 0); setR(p.armR, 0, -0.2, -1.0); setR(p.foreR, 0, -0.3, 0); },
  (p) => { set(p.armL, 0, 0, -0.65); set(p.foreL, 0, 0, 0); setR(p.armR, 0, 0, -0.65); setR(p.foreR, 0, 0, 0); },
  (p) => { set(p.armL, 0, -0.9, -0.7); set(p.foreL, 0, -1.5, 0.35); setR(p.armR, 0, -0.9, -0.7); setR(p.foreR, 0, -1.5, -0.35); },
  (p) => { setR(p.armR, 0, -0.8, -0.85); setR(p.foreR, 0, 0, 0); set(p.armL, 0, -0.2, 0.6); set(p.foreL, 0, 0, 1.2); },
];
const ARM_KEYS = ['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'];
const _ka = makePose();
const _kb = makePose();
function tiktok(b, p) {
  bounce(b, p);
  const e = b * 2;
  const k = Math.floor(e);
  const f = e - k;
  const n = T_ARMS.length;
  base(_ka); T_ARMS[((k % n) + n) % n](_ka);
  base(_kb); T_ARMS[(((k + 1) % n) + n) % n](_kb);
  const t = smooth(Math.min(1, f / 0.36));
  for (const key of ARM_KEYS) for (let j = 0; j < 3; j++) p[key][j] = lerp(_ka[key][j], _kb[key][j], t);
  p.chest[1] += 0.12 * Math.sin(PI * e * 0.5);
  p.head[0] += 0.05 * Math.exp(-f * 6);
}

const MOVES = {
  groove, party, twist, hype, twerk, spin, robot, chill,
  bounce, shuffle, wave, bodyroll, shimmy, headbang, disco, sprinkler,
  cabbage, roll, jump, salsa, vogue, sway, glide, pump,
  zanku, shaku, gwara, azonto, shoki, sekem, woah, shoot, griddy, tiktok,
  idle,
};

// dance styles: which moves belong to each, and which Auto uses at low / mid / high energy
export const STYLES = [
  { id: 'mix', label: 'Mix' },
  { id: 'afro', label: 'Afro' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'club', label: 'Club' },
  { id: 'chill', label: 'Chill' },
];
const STYLE_POOLS = {
  afro: {
    low: ['sekem', 'azonto', 'shaku'],
    mid: ['shaku', 'azonto', 'sekem', 'shoki', 'gwara'],
    high: ['zanku', 'gwara', 'shaku', 'shoki', 'azonto'],
  },
  tiktok: {
    low: ['woah', 'tiktok', 'sway', 'bounce'],
    mid: ['woah', 'tiktok', 'griddy', 'shoot', 'bounce', 'twerk'],
    high: ['shoot', 'griddy', 'woah', 'twerk', 'tiktok', 'jump'],
  },
  club: {
    low: ['groove', 'wave', 'bodyroll', 'glide'],
    mid: ['groove', 'party', 'twist', 'shimmy', 'disco', 'cabbage', 'roll', 'vogue', 'robot', 'sprinkler'],
    high: ['hype', 'shuffle', 'headbang', 'pump', 'jump', 'party', 'spin', 'cabbage'],
  },
  chill: {
    low: ['chill', 'sway', 'bodyroll', 'wave', 'glide', 'salsa'],
    mid: ['groove', 'sway', 'bodyroll', 'wave', 'glide', 'salsa'],
    high: ['groove', 'salsa', 'bodyroll', 'wave', 'sway'],
  },
};
// landing page: upright moves only, so the head stays in frame above the screen edge
STYLE_POOLS.peek = {
  low: ['chill', 'sway', 'groove', 'wave'],
  mid: ['groove', 'bounce', 'shimmy', 'wave', 'roll', 'tiktok', 'party'],
  high: ['bounce', 'party', 'pump', 'shimmy', 'tiktok', 'roll'],
};
// intro "stage": legs are hidden behind the black band, so lean on upper-body moves
STYLE_POOLS.stage = {
  low: ['groove', 'sway', 'wave', 'bodyroll', 'shaku'],
  mid: ['groove', 'bounce', 'shaku', 'wave', 'shimmy', 'azonto', 'tiktok', 'woah'],
  high: ['party', 'bounce', 'shimmy', 'shaku', 'pump', 'tiktok', 'woah'],
};
STYLE_POOLS.mix = {
  low: ['chill', 'sway', 'bodyroll', 'wave', 'glide', 'groove', 'salsa', 'roll', 'sekem', 'woah'],
  mid: [...new Set([...STYLE_POOLS.club.mid, 'bounce', 'salsa', 'twerk', 'shaku', 'azonto', 'woah', 'tiktok', 'griddy'])],
  high: [...new Set([...STYLE_POOLS.club.high, 'twerk', 'bounce', 'shimmy', 'sprinkler', 'zanku', 'gwara', 'shoot', 'shoki'])],
};
const styleMoves = (st) => [...new Set([...STYLE_POOLS[st].mid, ...STYLE_POOLS[st].low, ...STYLE_POOLS[st].high])];

const LABELS = {
  groove: 'Groove', bounce: 'Two-step', party: 'Party', hype: 'Hype', shuffle: 'Running man', jump: 'Jumps',
  pump: 'Fist pump', headbang: 'Headbang', twerk: 'Twerk', shimmy: 'Shimmy', bodyroll: 'Body roll',
  wave: 'Arm wave', twist: 'Twist', cabbage: 'Cabbage patch', roll: 'Roll it', sprinkler: 'Sprinkler',
  disco: 'Disco', vogue: 'Vogue', salsa: 'Salsa', glide: 'Glide', robot: 'Robot', spin: 'Spin', sway: 'Sway',
  chill: 'Chill', zanku: 'Zanku', shaku: 'Shaku Shaku', gwara: 'Gwara Gwara', azonto: 'Azonto',
  shoki: 'Shoki', sekem: 'Sekem', woah: 'Woah', shoot: 'Shoot', griddy: 'Griddy', tiktok: 'Arm choreo',
};
// chips shown for a style (Mix shows everything)
export function movesFor(style) {
  const ids = style === 'mix' ? Object.keys(LABELS) : styleMoves(style);
  return [{ id: 'auto', label: 'Auto' }, ...ids.map((id) => ({ id, label: LABELS[id] }))];
}
export const MOVE_LIST = movesFor('mix');

// without music, Auto walks through the style's moves in order
const AUTO_SEQ = {
  mix: [
    'groove', 'bounce', 'shaku', 'wave', 'twerk', 'woah', 'cabbage', 'zanku', 'disco', 'shuffle', 'azonto', 'bodyroll',
    'griddy', 'party', 'gwara', 'sprinkler', 'shimmy', 'tiktok', 'vogue', 'hype', 'shoki', 'roll', 'shoot', 'twist',
    'sekem', 'glide', 'pump', 'salsa', 'spin', 'headbang', 'robot', 'jump', 'sway', 'chill',
  ],
};
for (const st of ['afro', 'tiktok', 'club', 'chill']) AUTO_SEQ[st] = styleMoves(st);
AUTO_SEQ.stage = ['groove', 'shaku', 'bounce', 'wave', 'azonto', 'shimmy', 'tiktok', 'woah', 'party', 'bodyroll'];
AUTO_SEQ.peek = ['chill', 'groove', 'bounce', 'wave', 'shimmy', 'sway', 'roll', 'party', 'tiktok', 'groove'];

// one-sided moves alternate between left and right each time they come up
const ASYM = new Set(['disco', 'sprinkler', 'headbang', 'glide', 'pump', 'wave', 'spin', 'twerk', 'bodyroll', 'vogue', 'salsa', 'sekem', 'azonto', 'tiktok', 'zanku']);
// fine at any tempo; everything else goes half-time on fast songs
const FAST_OK = new Set(['headbang', 'shuffle', 'chill', 'sway']);

function lerpPose(out, a, b, t) {
  out.facing = a.facing + (b.facing - a.facing) * t;
  for (const k of KEYS) for (let j = 0; j < 3; j++) out[k][j] = a[k][j] + (b[k][j] - a[k][j]) * t;
}

export class DanceController {
  constructor() {
    this.beat = 0;
    this.ids = Object.keys(MOVES);
    this.w = Object.fromEntries(this.ids.map((id) => [id, id === 'chill' ? 1 : 0]));
    this.rate = Object.fromEntries(this.ids.map((id) => [id, 1]));
    this.mirror = Object.fromEntries(this.ids.map((id) => [id, false]));
    this.tmp = makePose();
    this.out = makePose();
    this.base = base(makePose());
    this.active = 'chill';
    this.history = [];
    this.slot = -1;
    this.pick = null;
    this.pickBeat = 0;
    this.pickLevel = 0.5;
    this.lastBar = 0;
    this.quietBeat = -99;
    this.lastDrop = -99;
    this.force = null;
    this.accent = 0;
    this.fixed = null; // debug: freeze at a beat
    this.style = 'mix';
  }

  // called when a move starts (its weight is ~0, so changing rate / side can't pop)
  begin(id, bpm) {
    // only while the move is (nearly) invisible – picked again mid fade-out, changing its
    // tempo or side would make it jump
    if (this.w[id] < 0.02) {
      this.rate[id] = id === 'idle' ? 120 / Math.max(40, bpm) : bpm > 138 && !FAST_OK.has(id) ? 0.5 : 1;
      if (ASYM.has(id)) this.mirror[id] = !this.mirror[id];
    }
    this.history.push(id);
    if (this.history.length > 5) this.history.shift();
  }

  pickFrom(pool) {
    const fresh = pool.filter((m) => !this.history.includes(m));
    const list = fresh.length ? fresh : pool.filter((m) => m !== this.pick);
    return list[(Math.random() * list.length) | 0];
  }

  // ext (optional): live music { bpm, beat, level, energy, hit } – the beat clock phase-locks to it
  update(dt, move, bpm, energy, ext = null, style = 'mix') {
    if (style !== this.style) { this.style = style; this.slot = -1; this.force = 'style'; }
    const pools = STYLE_POOLS[style] || STYLE_POOLS.mix;
    const synced = ext && ext.bpm > 0;
    if (synced) bpm = ext.bpm;
    this.beat += (dt * bpm) / 60;
    if (synced) {
      let err = (ext.beat - this.beat) % 1;
      if (err > 0.5) err -= 1;
      else if (err < -0.5) err += 1;
      this.beat += err * Math.min(1, dt * 5);
    }
    if (this.fixed != null) this.beat = this.fixed;

    let target = move;
    if (move === 'auto') {
      const slot = Math.floor(this.beat / 16); // phrase = 4 bars
      const bar = Math.floor(this.beat / 4);
      if (synced) {
        // the drop: loud kick right after a quiet stretch → instant hype + a big accent
        if (ext.energy < 0.35) this.quietBeat = this.beat;
        if (ext.hit && ext.energy > 0.7 && this.beat - this.quietBeat < 6 && this.beat - this.lastDrop > 16) {
          this.lastDrop = this.beat;
          this.accent = 1;
          this.force = 'high';
        }
        // section change (much louder / quieter than when the move was picked) → switch at the bar line
        const section = this.pick && bar !== this.lastBar && this.beat - this.pickBeat >= 8 && Math.abs(ext.level - this.pickLevel) > 0.18;
        if (slot !== this.slot || !this.pick || section || (this.force && bar !== this.lastBar) || this.force === 'high') {
          const lv = ext.level;
          const pool = this.force === 'high' ? pools.high : lv < 0.42 ? pools.low : lv < 0.66 ? pools.mid : pools.high;
          this.pick = this.pickFrom(pool);
          this.slot = slot;
          this.pickBeat = this.beat;
          this.pickLevel = lv;
          this.force = null;
        }
        target = this.pick;
      } else {
        if (slot !== this.slot) {
          this.slot = slot;
          const seq = AUTO_SEQ[style] || AUTO_SEQ.mix;
          this.pick = seq[((slot % seq.length) + seq.length) % seq.length];
        }
        target = this.pick;
      }
      this.lastBar = bar;
    }
    if (target !== this.active) this.begin(target, bpm);
    this.active = target;

    const k = this.fixed != null ? 1 : 1 - Math.exp(-dt * 3.2);
    let sum = 0;
    for (const id of this.ids) {
      this.w[id] += ((id === target ? 1 : 0) - this.w[id]) * k;
      sum += this.w[id];
    }
    const out = this.out;
    out.facing = 0;
    let fs = 0, fc = 0;
    for (const key of KEYS) { out[key][0] = 0; out[key][1] = 0; out[key][2] = 0; }
    for (const id of this.ids) {
      const w = this.w[id] / sum;
      if (w < 0.001) continue;
      MOVES[id](this.beat * this.rate[id], this.tmp);
      if (this.mirror[id]) mirrorPose(this.tmp);
      fs += Math.sin(this.tmp.facing) * w;
      fc += Math.cos(this.tmp.facing) * w;
      for (const key of KEYS) for (let j = 0; j < 3; j++) out[key][j] += this.tmp[key][j] * w;
    }
    out.facing = Math.hypot(fs, fc) > 1e-4 ? Math.atan2(fs, fc) : 0;
    const b = this.base;
    out.facing *= energy > 0.15 ? 1 : energy / 0.15;
    for (const key of KEYS) for (let j = 0; j < 3; j++) out[key][j] = b[key][j] + (out[key][j] - b[key][j]) * energy;

    // accent: arms fly up into a V, chest opens, little hop
    if (this.accent > 0.001) {
      const e = Math.sin(Math.min(1, (1 - this.accent) * 3) * PI * 0.5) * this.accent;
      out.armL[2] += (1.2 - out.armL[2]) * e;
      out.armR[2] += (-1.2 - out.armR[2]) * e;
      out.foreL[2] *= 1 - e;
      out.foreR[2] *= 1 - e;
      out.chest[0] -= 0.15 * e;
      out.neck[0] -= 0.25 * e;
      out.hip[1] += 0.05 * e;
      this.accent *= Math.exp(-dt * 1.6);
    }
    return this.smooth(out, dt);
  }

  // Butter: every joint follows the dance through two critically damped springs in a row
  // (~45 ms each), so a move's snaps, keyframe hits and hand-offs become quick, smooth motions –
  // position, speed and acceleration all change smoothly, with no overshoot. Facing goes the
  // short way round.
  smooth(out, dt) {
    if (!this.sm || this.fixed != null) {
      this.sm = this.sm || [makePose(), makePose()];
      this.sv = this.sv || [makePose(), makePose()];
      for (let s = 0; s < 2; s++) {
        this.sm[s].facing = out.facing; this.sv[s].facing = 0;
        for (const k of KEYS) for (let j = 0; j < 3; j++) { this.sm[s][k][j] = out[k][j]; this.sv[s][k][j] = 0; }
      }
      return out;
    }
    const om = 2 / 0.045, x = om * Math.min(dt, 0.1);
    const ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const wrap = (v) => Math.atan2(Math.sin(v), Math.cos(v));
    let tgt = out;
    for (let s = 0; s < 2; s++) {
      const m = this.sm[s], v = this.sv[s];
      // facing: chase the target the short way round
      {
        const t = m.facing + wrap(tgt.facing - m.facing), ch = m.facing - t, tmp = (v.facing + om * ch) * dt;
        v.facing = (v.facing - om * tmp) * ex;
        m.facing = wrap(t + (ch + tmp) * ex);
      }
      for (const k of KEYS) {
        const mk = m[k], vk = v[k], tk = tgt[k];
        for (let j = 0; j < 3; j++) {
          const ch = mk[j] - tk[j], tmp = (vk[j] + om * ch) * dt;
          vk[j] = (vk[j] - om * tmp) * ex;
          mk[j] = tk[j] + (ch + tmp) * ex;
        }
      }
      tgt = m;
    }
    out.facing = tgt.facing;
    for (const k of KEYS) { out[k][0] = tgt[k][0]; out[k][1] = tgt[k][1]; out[k][2] = tgt[k][2]; }
    return out;
  }
}
