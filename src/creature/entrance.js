// Jump-in entrances. He waits below the bottom edge in his rest stance, launches up on a
// real ballistic arc, lands, and keyframes carry him from the landing back into the rest
// stance – every pose is built on top of the rest pose, so nothing snaps at the end.
import { KEYS, base, makePose } from './dance.js';

const set = (a, x, y, z) => { a[0] = x; a[1] = y; a[2] = z; };
const setR = (a, x, y, z) => { a[0] = x; a[1] = -y; a[2] = -z; }; // right side, mirrored
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

// pose builders (left-side conventions, setR mirrors): arm z + raises, arm y − swings forward
const P = {
  rest: (p) => base(p),
  // ---- air
  launch: (p) => { // stretched long, arms thrown up in a V
    base(p);
    set(p.armL, 0, -0.25, 1.25); set(p.foreL, 0, 0, 0.1);
    setR(p.armR, 0, -0.25, 1.25); setR(p.foreR, 0, 0, 0.1);
    set(p.chest, -0.12, 0, 0); set(p.neck, -0.2, 0, 0);
    set(p.footL, 0.02, -0.02, 0); set(p.footR, -0.02, -0.02, 0);
    set(p.footLR, -0.5, 0.1, 0); set(p.footRR, -0.5, -0.1, 0);
  },
  tuck: (p) => { // knees up at the top of the arc
    base(p);
    p.hip[1] = 0.02;
    set(p.armL, 0, -0.6, 0.55); set(p.foreL, 0, -0.9, 0.3);
    setR(p.armR, 0, -0.6, 0.55); setR(p.foreR, 0, -0.9, 0.3);
    set(p.spine, 0.12, 0, 0); set(p.chest, 0.1, 0, 0);
    set(p.footL, 0.04, 0.3, 0.12); set(p.footR, -0.04, 0.3, 0.12);
    set(p.footLR, 0.5, 0.15, 0); set(p.footRR, 0.5, -0.15, 0);
    p.knee[0] = 0.45;
  },
  reach: (p) => { // legs reaching down for the floor, arms out for balance
    base(p);
    set(p.armL, 0, -0.1, 0.15); set(p.foreL, 0, -0.2, 0.15);
    setR(p.armR, 0, -0.1, 0.15); setR(p.foreR, 0, -0.2, 0.15);
    set(p.chest, 0.05, 0, 0);
    set(p.footL, 0.05, 0.02, 0.04); set(p.footR, -0.05, 0.02, 0.04);
    p.knee[0] = 0.2;
  },
  fly: (p) => { // superhero flight: right fist punched straight up, left arm tight by the side
    base(p);
    setR(p.armR, 0, -0.05, 1.5); setR(p.foreR, 0, 0, 0);
    setR(p.handR, 0, 0, 0);
    set(p.armL, 0, 0.1, -1.25); set(p.foreL, 0, -0.1, 0);
    set(p.chest, -0.1, -0.15, 0); set(p.neck, -0.25, 0, 0); set(p.head, 0, 0.1, 0);
    set(p.footL, 0.0, 0.0, 0.0); set(p.footR, -0.0, 0.06, -0.06);
    set(p.footLR, -0.6, 0, 0); set(p.footRR, -0.6, 0, 0);
  },
  dive: (p) => { // coming down: knees cocked, fist pulled back ready to hit the ground
    base(p);
    p.hip[1] = 0.0;
    set(p.spine, 0.25, 0, 0); set(p.chest, 0.2, 0, 0); set(p.neck, 0.15, 0, 0);
    setR(p.armR, 0, 0.3, 0.2); setR(p.foreR, 0, -1.4, 0);
    set(p.armL, 0, 0.5, 0.3); set(p.foreL, 0, -0.2, 0);
    set(p.footL, 0.06, 0.2, 0.2); set(p.footR, -0.04, 0.24, -0.2);
    p.knee[0] = 0.35;
  },
  // three-point superhero landing: deep crouch, left foot planted forward, right knee down
  // behind, right fist on the floor, left arm swept back, head bowed
  heroLand: (p, deep = 1) => {
    base(p);
    p.hip[1] = -0.36 * deep;
    p.hip[2] = -0.08 * deep;
    set(p.hipR, 0.35 * deep, -0.15, 0);
    set(p.spine, 0.28 * deep, 0, 0);
    set(p.chest, 0.25 * deep, 0.15, 0);
    set(p.neck, 0.35 * deep, 0, 0);
    set(p.head, 0.15 * deep, -0.1, 0);
    setR(p.armR, 0, -1.2, -0.55); setR(p.foreR, 0, -0.15, 0); setR(p.handR, 0, 0, 0.4);
    set(p.armL, 0, 0.75, -0.25); set(p.foreL, 0, -0.15, 0); set(p.handL, 0, 0, -0.3);
    set(p.footL, 0.08, 0, 0.26);
    set(p.footR, -0.06, 0.03, -0.36);
    set(p.footLR, 0, 0.2, 0); set(p.footRR, 0.9, -0.1, 0);
    p.knee[0] = 0.25;
  },
  heroLook: (p) => { // still kneeling, head comes up to look at you
    P.heroLand(p, 0.92);
    set(p.neck, -0.15, 0, 0); set(p.head, -0.1, 0, 0);
    set(p.chest, 0.05, 0.1, 0); set(p.spine, 0.25, 0, 0);
  },
  squash: (p) => { // impact: knees give, chest folds, arms fling down and out
    base(p);
    p.hip[1] = -0.3;
    set(p.spine, 0.2, 0, 0); set(p.chest, 0.28, 0, 0); set(p.neck, 0.1, 0, 0);
    set(p.armL, 0, -0.35, -0.35); set(p.foreL, 0, -0.4, 0.2);
    setR(p.armR, 0, -0.35, -0.35); setR(p.foreR, 0, -0.4, 0.2);
    set(p.footL, 0.06, 0, 0); set(p.footR, -0.06, 0, 0);
    p.knee[0] = 0.6;
  },
  tada: (p) => { // spring back up, arms in a big V
    base(p);
    p.hip[1] = -0.02;
    set(p.armL, 0, -0.2, 1.15); set(p.foreL, 0, 0, 0.15); set(p.handL, 0, 0, 0.4);
    setR(p.armR, 0, -0.2, 1.15); setR(p.foreR, 0, 0, 0.15); setR(p.handR, 0, 0, 0.4);
    set(p.chest, -0.12, 0, 0); set(p.neck, -0.18, 0, 0);
  },
  spinTuck: (p) => { // spinning: arms hugged in, legs together
    base(p);
    set(p.armL, 0, -0.8, -0.2); set(p.foreL, 0, -1.9, 0.3);
    setR(p.armR, 0, -0.8, -0.2); setR(p.foreR, 0, -1.9, 0.3);
    set(p.neck, -0.1, 0, 0);
    set(p.footL, 0.0, 0.05, 0); set(p.footR, -0.0, 0.05, 0);
    set(p.footLR, -0.3, 0, 0); set(p.footRR, -0.3, 0, 0);
  },
  wide: (p) => { // landed wide: arms out flat, chest open, little bow of the knees
    base(p);
    p.hip[1] = -0.12;
    set(p.armL, 0, -0.1, 0.05); set(p.foreL, 0, 0, 0.1); set(p.handL, 0, 0, 0.5);
    setR(p.armR, 0, -0.1, 0.05); setR(p.foreR, 0, 0, 0.1); setR(p.handR, 0, 0, 0.5);
    set(p.chest, -0.1, 0, 0); set(p.neck, -0.12, 0, 0);
    set(p.footL, 0.1, 0, 0); set(p.footR, -0.1, 0, 0);
    p.knee[0] = 0.3;
  },
};

// style = physics + keyframes. Air keys are at flight fraction f (0 launch → 1 touchdown),
// ground keys at seconds after touchdown; the last ground key is always the rest pose.
export const JUMPS = {
  pop: {
    peak: 0.55, g: 22, shake: 0.06, burst: 300,
    air: [[0, 'launch'], [0.4, 'launch'], [0.62, 'tuck'], [0.88, 'reach'], [1, 'reach']],
    ground: [[0, 'reach'], [0.07, 'squash'], [0.14, 'squash'], [0.38, 'tada'], [0.8, 'tada'], [1.4, 'rest']],
  },
  hero: {
    peak: 1.5, g: 26, shake: 0.13, burst: 520,
    air: [[0, 'fly'], [0.55, 'fly'], [0.8, 'dive'], [1, 'dive']],
    ground: [[0, 'dive'], [0.08, 'heroLand'], [0.95, 'heroLand'], [1.35, 'heroLook'], [1.75, 'heroLook'], [2.6, 'rest']],
  },
  spin: {
    peak: 0.9, g: 22, shake: 0.06, burst: 360, spins: 1,
    air: [[0, 'launch'], [0.22, 'spinTuck'], [0.8, 'spinTuck'], [1, 'reach']],
    ground: [[0, 'reach'], [0.07, 'squash'], [0.13, 'squash'], [0.36, 'wide'], [0.9, 'wide'], [1.5, 'rest']],
  },
};
export const JUMP_IDS = Object.keys(JUMPS);

const Y0 = -3.6; // waiting position, well below the bottom edge
const _a = makePose();
const cache = {};
function poseOf(name) {
  if (!cache[name]) { cache[name] = makePose(); P[name](cache[name]); }
  return cache[name];
}
function sample(keys, x, out) {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [t0, n0] = keys[i], [t1, n1] = keys[Math.min(i + 1, keys.length - 1)];
  const k = t1 > t0 ? smooth(clamp01((x - t0) / (t1 - t0))) : 1;
  const a = poseOf(n0), b = poseOf(n1);
  for (const key of KEYS) for (let j = 0; j < 3; j++) out[key][j] = a[key][j] + (b[key][j] - a[key][j]) * k;
  return x >= keys[keys.length - 1][0];
}

/**
 * Drive one frame of an entrance. `t` = seconds since launch (negative = still waiting).
 * Blends the entrance pose over `pose` (his live rest/idle pose) and returns the body
 * offset, or null once the entrance is over.
 */
export function entranceFrame(id, t, pose, info) {
  const J = JUMPS[id] || JUMPS.pop;
  const V = Math.sqrt(2 * J.g * (J.peak - Y0));
  const T = V / J.g + Math.sqrt((2 * J.peak) / J.g);
  info.T = T;
  let y = 0, yaw = 0, done = false, w = 1;
  if (t < 0) {
    y = Y0;
    sample([[0, 'launch']], 0, _a);
  } else if (t < T) {
    y = Y0 + V * t - 0.5 * J.g * t * t;
    sample(J.air, t / T, _a);
    if (J.spins) yaw = J.spins * Math.PI * 2 * smooth(clamp01((t / T - 0.12) / 0.8));
  } else {
    const u = t - T;
    done = sample(J.ground, u, _a);
    const end = J.ground[J.ground.length - 1][0];
    w = 1 - smooth(clamp01((u - (end - 0.5)) / 0.5)); // hand back to the live pose at the very end
  }
  for (const key of KEYS) for (let j = 0; j < 3; j++) pose[key][j] += (_a[key][j] - pose[key][j]) * w;
  pose.facing = pose.facing * (1 - w) + yaw;
  info.y = y;
  info.landed = t >= T;
  info.weight = w;
  return done ? null : info;
}
