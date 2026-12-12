import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Bind-pose skeleton (root-local metres, character faces +Z, its left is +X)
// ---------------------------------------------------------------------------
export const BONE_DEFS = [
  { name: 'hips', parent: -1, pos: [0, 0.95, 0] },
  { name: 'spine', parent: 0, pos: [0, 1.1, 0] },
  { name: 'chest', parent: 1, pos: [0, 1.3, 0] },
  { name: 'neck', parent: 2, pos: [0, 1.54, 0] },
  { name: 'head', parent: 3, pos: [0, 1.64, 0] },
  { name: 'armL', parent: 2, pos: [0.25, 1.47, 0] },
  { name: 'foreL', parent: 5, pos: [0.54, 1.4, 0] },
  { name: 'handL', parent: 6, pos: [0.8, 1.34, 0] },
  { name: 'armR', parent: 2, pos: [-0.25, 1.47, 0] },
  { name: 'foreR', parent: 8, pos: [-0.54, 1.4, 0] },
  { name: 'handR', parent: 9, pos: [-0.8, 1.34, 0] },
  { name: 'legL', parent: 0, pos: [0.14, 0.9, 0] },
  { name: 'shinL', parent: 11, pos: [0.15, 0.5, 0.012] },
  { name: 'footL', parent: 12, pos: [0.15, 0.1, 0] },
  { name: 'legR', parent: 0, pos: [-0.14, 0.9, 0] },
  { name: 'shinR', parent: 14, pos: [-0.15, 0.5, 0.012] },
  { name: 'footR', parent: 15, pos: [-0.15, 0.1, 0] },
];
export const NUM_BONES = BONE_DEFS.length;
const BI = Object.fromEntries(BONE_DEFS.map((b, i) => [b.name, i]));

// Body volume: tapered capsules, smooth-unioned into one blobby SDF.
const cap = (a, b, r0, r1, bone) => ({ a, b, r0, r1, bone: BI[bone] });
const mx = ([x, y, z]) => [-x, y, z];
const LEFT = [
  cap([0.24, 1.47, 0], [0.54, 1.4, 0], 0.11, 0.095, 'armL'),
  cap([0.54, 1.4, 0], [0.8, 1.34, 0], 0.095, 0.085, 'foreL'),
  cap([0.84, 1.33, 0], [0.92, 1.31, 0.01], 0.105, 0.09, 'handL'),
  cap([0.14, 0.88, 0], [0.15, 0.52, 0.012], 0.15, 0.12, 'legL'),
  cap([0.15, 0.5, 0.012], [0.15, 0.15, 0], 0.12, 0.1, 'shinL'),
  cap([0.15, 0.075, -0.035], [0.16, 0.075, 0.13], 0.085, 0.085, 'footL'),
];
export const CAPSULES = [
  cap([0, 0.86, 0], [0, 1.04, 0], 0.25, 0.27, 'hips'),
  cap([0, 1.04, 0.01], [0, 1.24, 0.01], 0.27, 0.28, 'spine'),
  cap([0, 1.24, 0], [0, 1.42, 0], 0.28, 0.25, 'chest'),
  cap([-0.2, 1.44, 0], [0.2, 1.44, 0], 0.15, 0.15, 'chest'),
  cap([0, 1.5, 0], [0, 1.62, 0.01], 0.13, 0.13, 'neck'),
  cap([0, 1.74, 0.01], [0, 1.8, 0.03], 0.2, 0.18, 'head'),
  ...LEFT,
  ...LEFT.map((c) => ({
    ...c,
    a: mx(c.a),
    b: mx(c.b),
    bone: BI[BONE_DEFS[c.bone].name.replace(/L$/, 'R')],
  })),
];

const CAP = CAPSULES.map((c) => {
  const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], dz = c.b[2] - c.a[2];
  return {
    ...c,
    ax: c.a[0], ay: c.a[1], az: c.a[2], dx, dy, dz,
    bb: Math.max(dx * dx + dy * dy + dz * dz, 1e-8),
    len: Math.sqrt(dx * dx + dy * dy + dz * dz),
  };
});

function capDist(c, x, y, z) {
  const px = x - c.ax, py = y - c.ay, pz = z - c.az;
  let h = (px * c.dx + py * c.dy + pz * c.dz) / c.bb;
  h = h < 0 ? 0 : h > 1 ? 1 : h;
  const qx = px - c.dx * h, qy = py - c.dy * h, qz = pz - c.dz * h;
  return Math.sqrt(qx * qx + qy * qy + qz * qz) - (c.r0 + (c.r1 - c.r0) * h);
}

const SMOOTH = 0.07;
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function bodySDF(x, y, z) {
  let d = capDist(CAP[0], x, y, z);
  for (let i = 1; i < CAP.length; i++) d = smin(d, capDist(CAP[i], x, y, z), SMOOTH);
  return d;
}

const G = [0, 0, 0];
const E = 0.0015;
function grad(x, y, z) {
  const a = bodySDF(x + E, y - E, z - E);
  const b = bodySDF(x - E, y - E, z + E);
  const c = bodySDF(x - E, y + E, z - E);
  const d = bodySDF(x + E, y + E, z + E);
  let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
  const l = Math.hypot(gx, gy, gz) || 1;
  G[0] = gx / l; G[1] = gy / l; G[2] = gz / l;
  return G;
}

// Skin weights are only blended between a bone and its direct parent/children,
// so e.g. the inner faces of the two legs never pull on each other.
const NEIGHBOURS = BONE_DEFS.map((b, i) => {
  const n = new Set();
  if (b.parent >= 0) n.add(b.parent);
  BONE_DEFS.forEach((o, j) => o.parent === i && n.add(j));
  return [...n];
});

/**
 * Scatter `count` points over the blobby body surface.
 * Returns rest-pose position, normal, two bone indices and a blend weight per point.
 */
export function sampleSurface(count, rng) {
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const bones = new Float32Array(count * 2);
  const weight = new Float32Array(count);

  const areas = CAP.map((c) => {
    const r = (c.r0 + c.r1) * 0.5;
    return 2 * Math.PI * r * c.len + 4 * Math.PI * r * r;
  });
  const total = areas.reduce((a, b) => a + b, 0);
  const cdf = [];
  areas.reduce((acc, a) => (cdf.push((acc + a) / total), acc + a), 0);

  const boneDist = new Float32Array(NUM_BONES);
  let n = 0;
  let guard = 0;
  while (n < count && guard < count * 25) {
    guard++;
    const r0 = rng();
    let ci = 0;
    while (cdf[ci] < r0) ci++;
    const c = CAP[ci];
    const u = rng();
    const rad = c.r0 + (c.r1 - c.r0) * u;
    const z0 = rng() * 2 - 1, ph = rng() * Math.PI * 2, s0 = Math.sqrt(1 - z0 * z0);
    let x = c.ax + c.dx * u + s0 * Math.cos(ph) * rad;
    let y = c.ay + c.dy * u + s0 * Math.sin(ph) * rad;
    let z = c.az + c.dz * u + z0 * rad;

    // buried inside another part -> skip (keeps density even). Test each other
    // capsule directly: the smooth-union SDF dips negative across whole blend zones.
    let buried = false;
    for (let j = 0; j < CAP.length; j++) {
      if (j !== ci && capDist(CAP[j], x, y, z) < -0.02) { buried = true; break; }
    }
    if (buried) continue;
    for (let it = 0; it < 3; it++) {
      const d = bodySDF(x, y, z);
      const g = grad(x, y, z);
      x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
    }
    if (Math.abs(bodySDF(x, y, z)) > 0.006) continue;
    const g = grad(x, y, z);
    if (g[1] < -0.55 && y < 0.2) continue; // soles of the feet

    // skin weights
    boneDist.fill(1e9);
    for (let i = 0; i < CAP.length; i++) {
      const d = capDist(CAP[i], x, y, z);
      if (d < boneDist[CAP[i].bone]) boneDist[CAP[i].bone] = d;
    }
    let p = 0;
    for (let i = 1; i < NUM_BONES; i++) if (boneDist[i] < boneDist[p]) p = i;
    let q = p;
    let dq = 1e9;
    for (const nb of NEIGHBOURS[p]) if (boneDist[nb] < dq) { dq = boneDist[nb]; q = nb; }
    const wq = q === p ? 0 : 0.5 * Math.exp(-(dq - boneDist[p]) / 0.03);

    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    nrm[n * 3] = g[0]; nrm[n * 3 + 1] = g[1]; nrm[n * 3 + 2] = g[2];
    bones[n * 2] = p; bones[n * 2 + 1] = q;
    weight[n] = 1 - wq;
    n++;
  }
  return { count: n, pos, nrm, bones, weight };
}

// ---------------------------------------------------------------------------
// Rig
// ---------------------------------------------------------------------------
export function createRig() {
  const root = new THREE.Group();
  root.name = 'creature-rig';
  const rest = BONE_DEFS.map((d) => new THREE.Vector3(...d.pos));
  const bones = BONE_DEFS.map((d) => {
    const b = new THREE.Bone();
    b.name = d.name;
    return b;
  });
  BONE_DEFS.forEach((d, i) => {
    if (d.parent < 0) {
      bones[i].position.copy(rest[i]);
      root.add(bones[i]);
    } else {
      bones[i].position.copy(rest[i]).sub(rest[d.parent]);
      bones[d.parent].add(bones[i]);
    }
  });
  const bindInv = rest.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));

  // probe point per bone (centre of its capsules) for secondary-motion dynamics
  const probes = rest.map((r, i) => {
    const cs = CAP.filter((c) => c.bone === i);
    if (!cs.length) return r.clone();
    const v = new THREE.Vector3();
    cs.forEach((c) => v.add(new THREE.Vector3(c.ax + c.dx * 0.5, c.ay + c.dy * 0.5, c.az + c.dz * 0.5)));
    return v.divideScalar(cs.length);
  });

  // limb lengths + bind frames for analytic IK (arms + legs)
  const len = [];
  const bindFrameT = [];
  for (const i of [5, 6, 8, 9, 11, 12, 14, 15]) {
    const u = rest[i + 1].clone().sub(rest[i]);
    len[i] = u.length();
    u.normalize();
    const zf = new THREE.Vector3(0, 0, 1).addScaledVector(u, -u.z).normalize();
    const xf = new THREE.Vector3().crossVectors(u, zf);
    bindFrameT[i] = new THREE.Matrix4().makeBasis(xf, u, zf).transpose();
  }

  root.updateMatrixWorld(true);
  return { root, bones, rest, bindInv, probes, len, bindFrameT };
}

/**
 * Invisible hit proxies for pointer events. Optionally a solid inner core
 * (pass a material) — off by default so the creature is pure fur/flowers.
 */
export function attachBody(rig, bodyMat = null) {
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const up = new THREE.Vector3(0, 1, 0);
  for (const c of CAP) {
    const a = new THREE.Vector3(c.ax, c.ay, c.az);
    const d = new THREE.Vector3(c.dx, c.dy, c.dz);
    const mid = a.clone().addScaledVector(d, 0.5).sub(rig.rest[c.bone]);
    const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
    const r = (c.r0 + c.r1) * 0.5;

    if (bodyMat) {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.97, c.len, 6, 14), bodyMat);
      body.position.copy(mid);
      body.quaternion.copy(q);
      body.castShadow = true;
      body.receiveShadow = true;
      body.raycast = () => {};
      rig.bones[c.bone].add(body);
    }

    const hit = new THREE.Mesh(new THREE.CapsuleGeometry(r + 0.14, c.len, 3, 8), hitMat);
    hit.position.copy(mid);
    hit.quaternion.copy(q);
    hit.userData.hitProxy = true;
    rig.bones[c.bone].add(hit);
  }
}
